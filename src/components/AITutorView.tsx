import { useState } from 'react';
import { Sparkles, Volume2, Compass, Bot } from 'lucide-react';
import { AIGeneratedLesson, AIStatus, AISuggestion, ProgressState } from '../types/game';
import { ISLANDS } from '../data/curriculum';
import { speakEnglish } from '../utils/speech';
import { getTodayKey } from '../utils/storage';

interface AITutorViewProps {
  aiStatus: AIStatus;
  progress: ProgressState;
  onLogAIActivity: (labelAr: string, detailAr: string) => void;
}

export function AITutorView({ aiStatus, progress, onLogAIActivity }: AITutorViewProps) {
  const [topicInput, setTopicInput] = useState('الفضاء والكواكب');
  const [loadingGen, setLoadingGen] = useState(false);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [lesson, setLesson] = useState<AIGeneratedLesson | null>(null);
  const [suggestion, setSuggestion] = useState<AISuggestion | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const handleGenerate = async () => {
    setErrorMsg('');
    if (!aiStatus.aiEnabled) {
      setErrorMsg(aiStatus.message);
      return;
    }
    setLoadingGen(true);
    setQuizAnswers({});
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: 2,
          topic: topicInput.trim() || 'العلوم والفضاء',
          existingWords: [],
        }),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setLesson(json.data);
        onLogAIActivity('توليد تحدٍ مع كيمو', `موضوع: ${topicInput}`);
      } else {
        setErrorMsg(json.error || 'تعذر توليد التحدي.');
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم المحلي.');
    } finally {
      setLoadingGen(false);
    }
  };

  const handleSuggest = async () => {
    setErrorMsg('');
    if (!aiStatus.aiEnabled) {
      setErrorMsg(aiStatus.message);
      return;
    }
    setLoadingSuggest(true);
    try {
      const todayStat = progress.dailyStats[getTodayKey()];
      const completedIslands = ISLANDS.filter((isl) =>
        isl.stages.every((s) => progress.completedStageIds.includes(s.id))
      ).map((i) => i.titleAr);

      const res = await fetch('/api/ai/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: 2,
          completedTopics: completedIslands,
          wrongWords: progress.wrongWords.map((w) => w.word),
          todayStats: todayStat || {},
        }),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setSuggestion(json.data);
        onLogAIActivity('طلب اقتراح من كيمو', json.data.recommendationTitle || 'اقتراح تعليمي');
      } else {
        setErrorMsg(json.error || 'تعذر توليد الاقتراح.');
      }
    } catch {
      setErrorMsg('تعذر الاتصال بالخادم المحلي.');
    } finally {
      setLoadingSuggest(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 18,
              background: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Bot size={28} />
          </div>
          <div>
            <h2 style={{ margin: 0 }}>🤖 المساعد الذكي "كيمو"</h2>
            <p style={{ margin: '2px 0 0', color: 'var(--text-muted)' }}>
              رفيقك الذكي في اللعبة: يولّد كلمات وجملًا إضافية للصف الرابع والخامس، يشرح الأخطاء، ويقترح مرحلتك القادمة!
            </p>
          </div>
        </div>

        <div className={`alert-box ${aiStatus.aiEnabled ? 'alert-success' : 'alert-warning'}`}>
          <span>{aiStatus.aiEnabled ? '✅' : '⚠️'}</span>
          <div>
            <div>{aiStatus.message}</div>
            {!aiStatus.aiEnabled && (
              <div style={{ fontSize: '0.88rem', marginTop: 4, fontWeight: 600 }}>
                لتفعيل كيمو: افتح ملف <code>.env</code> في جذر المشروع وضع مفتاح <code>GEMINI_API_KEY</code> أو{' '}
                <code>NVIDIA_API_KEY</code> ثم أعد تشغيل الخادم (انظر <code>README.md</code>).
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="alert-box alert-info" style={{ marginTop: 12 }}>
            <span>ℹ️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 14,
            marginTop: 16,
          }}
        >
          <div style={{ background: '#f8fafc', padding: 16, borderRadius: 18, border: '2px solid #e2e8f0' }}>
            <h3 style={{ marginTop: 0 }}>✨ تحدٍ مخصص من كيمو</h3>
            <label style={{ display: 'block', fontWeight: 700, marginBottom: 6 }}>اكتب موضوعاً تحبه:</label>
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="مثال: الفضاء، الديناصورات، التكنولوجيا..."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 12,
                border: '2px solid #cbd5e1',
                fontFamily: 'inherit',
                fontWeight: 700,
                marginBottom: 10,
              }}
            />
            <button className="btn btn-purple" onClick={handleGenerate} disabled={loadingGen}>
              <Sparkles size={17} />
              {loadingGen ? 'كيمو يجهّز التحدي...' : 'ولّد كلمات وتمرين مع كيمو'}
            </button>
          </div>

          <div style={{ background: '#f8fafc', padding: 16, borderRadius: 18, border: '2px solid #e2e8f0' }}>
            <h3 style={{ marginTop: 0 }}>🧭 ماذا ألعب بعد ذلك يا كيمو؟</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              يراجع كيمو مراحلك وإحصائياتك اليومية وكلماتك الخاطئة ليقترح لك أفضل خطوة تالية.
            </p>
            <button className="btn btn-primary" onClick={handleSuggest} disabled={loadingSuggest}>
              <Compass size={17} />
              {loadingSuggest ? 'كيمو يفكر...' : 'اقترح لي خطوتي القادمة'}
            </button>
          </div>
        </div>
      </div>

      {suggestion && (
        <div className="card" style={{ borderColor: '#93c5fd', background: '#eff6ff' }}>
          <h3 style={{ marginTop: 0 }}>🤖 {suggestion.greeting}</h3>
          <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#1d4ed8' }}>
            {suggestion.recommendationTitle}
          </div>
          <p style={{ fontWeight: 700 }}>{suggestion.reasonAr}</p>
          <div className="alert-box alert-success">
            <span>💪</span>
            <span>{suggestion.encouragement}</span>
          </div>
        </div>
      )}

      {lesson && (
        <div className="card" style={{ borderColor: '#c4b5fd' }}>
          <h3 style={{ marginTop: 0 }}>📚 {lesson.titleAr}</h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            {lesson.words.map((w, i) => (
              <div
                key={`${w.word}-${i}`}
                style={{
                  background: '#f8fafc',
                  borderRadius: 16,
                  padding: 14,
                  border: '2px solid #e2e8f0',
                }}
              >
                <div className="en-text" style={{ fontSize: '1.3rem', fontWeight: 700, color: '#1d4ed8' }}>
                  {w.word}
                </div>
                <div style={{ fontWeight: 800 }}>{w.arabic}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>({w.phonetic})</div>
                <div className="en-text" style={{ fontSize: '0.9rem', marginTop: 6 }}>
                  {w.exampleEn}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{w.exampleAr}</div>
                <button
                  className="btn btn-soft"
                  style={{ marginTop: 8, padding: '6px 12px', fontSize: '0.85rem' }}
                  onClick={() => speakEnglish(w.word, 0.85)}
                >
                  <Volume2 size={15} />
                  نطق
                </button>
              </div>
            ))}
          </div>

          {lesson.sentences?.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <h4>💬 جمل التحدي:</h4>
              <div style={{ display: 'grid', gap: 8 }}>
                {lesson.sentences.map((s, i) => (
                  <div
                    key={i}
                    style={{
                      background: '#f5f3ff',
                      padding: 12,
                      borderRadius: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div className="en-text" style={{ fontWeight: 700 }}>
                        {s.en}
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontWeight: 700 }}>{s.ar}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-primary" onClick={() => speakEnglish(s.en, 1.05)}>
                        <Volume2 size={15} />
                        سريع
                      </button>
                      <button className="btn btn-soft" onClick={() => speakEnglish(s.en, 0.6)}>
                        🐢 بطيء
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {lesson.quiz?.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <h4>📝 تمرين كيمو السريع:</h4>
              <div style={{ display: 'grid', gap: 12 }}>
                {lesson.quiz.map((q, qIndex) => {
                  const chosen = quizAnswers[qIndex];
                  return (
                    <div key={qIndex} style={{ background: '#f8fafc', padding: 14, borderRadius: 16 }}>
                      <div style={{ fontWeight: 800 }}>
                        {q.questionAr} <span className="en-text">({q.promptEn})</span>
                      </div>
                      <div className="options-grid">
                        {q.options.map((opt, optIdx) => {
                          let cls = 'option-btn';
                          if (chosen !== undefined) {
                            if (optIdx === q.correctIndex) cls += ' correct';
                            else if (optIdx === chosen) cls += ' wrong';
                          }
                          return (
                            <button
                              key={optIdx}
                              className={cls}
                              disabled={chosen !== undefined}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIndex]: optIdx }))}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {chosen !== undefined && chosen !== q.correctIndex && (
                        <div style={{ marginTop: 8, color: '#92400e', fontWeight: 700 }}>💡 تلميح كيمو: {q.hintAr}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
