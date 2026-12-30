import { useMemo, useState } from 'react';
import { Clock, CheckCircle2, XCircle, Trophy, Trash2, MapPin, Gamepad2, Volume2 } from 'lucide-react';
import { ProgressState } from '../types/game';
import { ISLANDS } from '../data/curriculum';
import { formatDurationAr, getTodayKey } from '../utils/storage';
import { speakEnglish } from '../utils/speech';

interface StatsViewProps {
  progress: ProgressState;
  onUpdateName: (name: string) => void;
  onResetProgress: () => void;
}

export function StatsView({ progress, onUpdateName, onResetProgress }: StatsViewProps) {
  const todayKey = getTodayKey();
  const currentMonthPrefix = todayKey.slice(0, 7); // YYYY-MM
  const availableDates = Object.keys(progress.dailyStats).sort((a, b) => b.localeCompare(a));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [nameInput, setNameInput] = useState(progress.childName);
  const [confirmReset, setConfirmReset] = useState(false);

  const stat = progress.dailyStats[selectedDate] || progress.dailyStats[todayKey];
  const totalAnswered = (stat?.correctCount || 0) + (stat?.wrongCount || 0);
  const accuracy = totalAnswered > 0 ? Math.round(((stat?.correctCount || 0) / totalAnswered) * 100) : 100;

  // Compute Today / This Week (7 days) / This Month play duration & total games
  const timeSummary = useMemo(() => {
    const now = new Date(`${todayKey}T00:00:00`);
    let weekSeconds = 0;
    let monthSeconds = 0;
    let totalGamesPlayed = 0;

    for (const [dateStr, d] of Object.entries(progress.dailyStats)) {
      totalGamesPlayed += (d.gamesWon || 0) + (d.quizzesCompleted || 0);
      if (dateStr.startsWith(currentMonthPrefix)) {
        monthSeconds += d.secondsSpent || 0;
      }
      const dt = new Date(`${dateStr}T00:00:00`);
      const diffDays = Math.floor((now.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays < 7) {
        weekSeconds += d.secondsSpent || 0;
      }
    }

    return {
      todaySeconds: progress.dailyStats[todayKey]?.secondsSpent || 0,
      weekSeconds,
      monthSeconds,
      totalGamesPlayed,
    };
  }, [progress.dailyStats, todayKey, currentMonthPrefix]);

  // Compute current stage reached
  const stageProgress = useMemo(() => {
    const flatStages = ISLANDS.flatMap((isl) =>
      isl.stages.map((s, idx) => ({
        island: isl,
        stage: s,
        stageNum: idx + 1,
      }))
    );
    const nextUnfinished =
      flatStages.find((entry) => !progress.completedStageIds.includes(entry.stage.id)) ||
      flatStages[flatStages.length - 1];

    return {
      totalStages: flatStages.length,
      completedCount: progress.completedStageIds.length,
      currentIslandTitle: nextUnfinished.island.titleAr,
      currentIslandEmoji: nextUnfinished.island.emoji,
      currentStageTitle: nextUnfinished.stage.titleAr,
      currentStageNum: nextUnfinished.stageNum,
      flatStages,
    };
  }, [progress.completedStageIds]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Duration: Today / Week / Month + Current Stage */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>📊 إحصائيات اللاعب الشاملة</h2>

        <div className="stats-grid">
          <div className="stat-tile">
            <Clock size={24} color="#2563eb" />
            <div className="stat-value">{formatDurationAr(timeSummary.todaySeconds)}</div>
            <div style={{ fontWeight: 800, color: 'var(--text-muted)' }}>مدة اللعب اليوم</div>
          </div>

          <div className="stat-tile">
            <Clock size={24} color="#7c3aed" />
            <div className="stat-value" style={{ color: '#6d28d9' }}>
              {formatDurationAr(timeSummary.weekSeconds)}
            </div>
            <div style={{ fontWeight: 800, color: 'var(--text-muted)' }}>مدة اللعب هذا الأسبوع</div>
          </div>

          <div className="stat-tile">
            <Clock size={24} color="#059669" />
            <div className="stat-value" style={{ color: '#059669' }}>
              {formatDurationAr(timeSummary.monthSeconds)}
            </div>
            <div style={{ fontWeight: 800, color: 'var(--text-muted)' }}>مدة اللعب هذا الشهر</div>
          </div>

          <div className="stat-tile">
            <Gamepad2 size={24} color="#ea580c" />
            <div className="stat-value" style={{ color: '#ea580c' }}>
              {timeSummary.totalGamesPlayed}
            </div>
            <div style={{ fontWeight: 800, color: 'var(--text-muted)' }}>إجمالي الألعاب المكتملة</div>
          </div>
        </div>

        {/* Stage Reached Banner */}
        <div
          style={{
            background: 'linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%)',
            border: '2px solid #93c5fd',
            borderRadius: 18,
            padding: 16,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <MapPin size={28} color="#2563eb" />
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.08rem' }}>
                المرحلة التي وصلت إليها: {stageProgress.currentIslandEmoji} {stageProgress.currentIslandTitle} —{' '}
                <span style={{ color: '#1d4ed8' }}>{stageProgress.currentStageTitle}</span>
              </div>
              <div style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem' }}>
                المراحل المكتملة: {stageProgress.completedCount} من {stageProgress.totalStages} • الكلمات المتعلمة:{' '}
                {progress.learnedWordIds.length} من 200
              </div>
            </div>
          </div>
          <span
            style={{
              background: '#2563eb',
              color: '#fff',
              padding: '6px 14px',
              borderRadius: 999,
              fontWeight: 900,
            }}
          >
            ⭐ {progress.stars} نجمة
          </span>
        </div>
      </div>

      {/* Games Played Breakdown */}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>🎮 الألعاب والمراحل التي تم لعبها</h3>
        {progress.completedStageIds.length === 0 ? (
          <div className="alert-box alert-info">
            <span>🗺️</span>
            <span>لم تكمل أي مرحلة بعد! ابدأ من خريطة الجزر وستظهر ألعابك المكتملة ونجومها هنا.</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
            {stageProgress.flatStages
              .filter((e) => progress.completedStageIds.includes(e.stage.id))
              .map(({ island, stage }) => (
                <div
                  key={stage.id}
                  style={{
                    background: '#f0fdf4',
                    border: '2px solid #86efac',
                    borderRadius: 16,
                    padding: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 900 }}>
                      {stage.icon} {stage.titleAr}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                      {island.emoji} {island.titleAr}
                    </div>
                  </div>
                  <div style={{ fontWeight: 900, color: '#ca8a04' }}>
                    {'⭐'.repeat(progress.stageStars[stage.id] || 1)}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Wrong Words List */}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>❌ الكلمات التي أخطأ فيها اللاعب ({progress.wrongWords.length})</h3>
        {progress.wrongWords.length === 0 ? (
          <div className="alert-box alert-success">
            <span>🌟</span>
            <span>ممتاز! لا توجد كلمات خاطئة مسجلة حالياً.</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
            {progress.wrongWords.map((w) => (
              <div
                key={w.wordId}
                style={{
                  background: '#fff7ed',
                  border: '2px solid #fed7aa',
                  borderRadius: 16,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>
                  <div className="en-text" style={{ fontWeight: 700, color: '#1d4ed8' }}>
                    {w.word}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>{w.arabic}</div>
                  <div style={{ fontSize: '0.78rem', color: '#991b1b', fontWeight: 700 }}>
                    أخطاء: {w.wrongCount}
                  </div>
                </div>
                <button className="btn btn-soft" style={{ padding: '6px 10px' }} onClick={() => speakEnglish(w.word, 0.85)}>
                  <Volume2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daily Activity Log */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>
            <Trophy size={20} style={{ verticalAlign: 'middle', marginLeft: 6, color: '#f59e0b' }} />
            سجل الإنجاز اليومي ({stat?.activities.length || 0} نشاط)
          </h3>
          <select
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              padding: '8px 14px',
              borderRadius: 12,
              border: '2px solid #cbd5e1',
              fontFamily: 'inherit',
              fontWeight: 700,
            }}
          >
            {availableDates.map((d) => (
              <option key={d} value={d}>
                {d === todayKey ? `اليوم (${d})` : d}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 14, fontWeight: 800 }}>
          <span style={{ color: '#059669' }}>
            <CheckCircle2 size={16} style={{ verticalAlign: 'middle' }} /> صحيح: {stat?.correctCount || 0}
          </span>
          <span style={{ color: '#dc2626' }}>
            <XCircle size={16} style={{ verticalAlign: 'middle' }} /> خطأ: {stat?.wrongCount || 0}
          </span>
          <span>🎯 الدقة: {accuracy}%</span>
        </div>

        {!stat || stat.activities.length === 0 ? (
          <div className="alert-box alert-info">
            <span>🌱</span>
            <span>لا توجد أنشطة مسجلة في هذا اليوم بعد.</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {stat.activities.map((act) => (
              <div
                key={act.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 14px',
                  borderRadius: 14,
                  background: act.isSuccess === false ? '#fef2f2' : '#f0fdf4',
                  border: `1px solid ${act.isSuccess === false ? '#fecaca' : '#bbf7d0'}`,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800 }}>
                    {act.isSuccess === false ? '❌' : '✅'} {act.labelAr}
                  </div>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>{act.detailAr}</div>
                </div>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {act.time}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Player Settings */}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>⚙️ إعدادات البطل</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="اسم اللاعب"
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              border: '2px solid #cbd5e1',
              fontFamily: 'inherit',
              fontWeight: 700,
              minWidth: 200,
            }}
          />
          <button className="btn btn-primary" onClick={() => onUpdateName(nameInput.trim() || 'بطل الإنجليزية')}>
            حفظ الاسم
          </button>

          {!confirmReset ? (
            <button className="btn btn-soft" onClick={() => setConfirmReset(true)}>
              <Trash2 size={16} />
              إعادة ضبط التقدم
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-danger"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
              >
                تأكيد الحذف
              </button>
              <button className="btn btn-soft" onClick={() => setConfirmReset(false)}>
                إلغاء
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
