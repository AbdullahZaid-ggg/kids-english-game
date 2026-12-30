import { useEffect, useState } from 'react';
import {
  Map,
  RotateCcw,
  BarChart3,
  Star,
  Flame,
  Clock,
} from 'lucide-react';
import { ISLANDS } from './data/curriculum';
import { Island, ProgressState, StageDef } from './types/game';
import {
  formatDurationAr,
  getPlayerRank,
  getTodayKey,
  loadProgress,
  recordQuestionOutcome,
  recordStageCompleted,
  resetProgress,
  saveProgress,
  tickTimeSpent,
} from './utils/storage';
import { WorldMapView } from './components/WorldMapView';
import { StagePlayerView } from './components/StagePlayerView';
import { ReviewView } from './components/ReviewView';
import { StatsView } from './components/StatsView';

type ActiveTab = 'map' | 'review' | 'stats';

export default function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [activeStage, setActiveStage] = useState<{ island: Island; stage: StageDef } | null>(null);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setProgress((prev) => tickTimeSpent(prev, 5));
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const rank = getPlayerRank(progress.points);
  const todayStat = progress.dailyStats[getTodayKey()];

  const findNextStage = (stage: StageDef): { island: Island; stage: StageDef } | null => {
    const flat = ISLANDS.flatMap((isl) => isl.stages.map((s) => ({ island: isl, stage: s })));
    const idx = flat.findIndex((x) => x.stage.id === stage.id);
    if (idx >= 0 && idx + 1 < flat.length) {
      return flat[idx + 1];
    }
    return null;
  };

  return (
    <div className="app-shell">
      {/* Game HUD Banner */}
      <header className="top-banner">
        <div className="brand-area">
          <div className="brand-logo">🏝️</div>
          <div>
            <h1 className="brand-title">مغامرة جزر الإنجليزية</h1>
            <p className="brand-sub">
              اللاعب: <strong>{progress.childName}</strong> • {rank.rankTitle} • المرحلة {progress.completedStageIds.length}/30
            </p>
          </div>
        </div>

        <div className="hud-pills">
          <div className="hud-pill">
            <Star size={17} fill="#fde047" color="#fde047" />
            <span>{progress.stars} نجمة</span>
          </div>
          <div className="hud-pill">
            <span>🏆 {progress.points} نقطة</span>
          </div>
          <div className="hud-pill">
            <Flame size={17} color="#fb923c" />
            <span>{progress.streakDays} يوم</span>
          </div>
          <div className="hud-pill">
            <Clock size={16} />
            <span>اليوم: {formatDurationAr(todayStat?.secondsSpent || 0)}</span>
          </div>
        </div>
      </header>

      {/* Compact Game Navigation */}
      <nav className="nav-tabs" aria-label="قائمة اللعبة">
        <button
          className={`nav-btn ${activeTab === 'map' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('map');
            setActiveStage(null);
          }}
        >
          <Map size={20} />
          <span>خريطة الجزر</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'review' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('review');
            setActiveStage(null);
          }}
        >
          <RotateCcw size={20} />
          <span>مراجعة الأخطاء</span>
          {progress.wrongWords.length > 0 && <span className="badge-count">{progress.wrongWords.length}</span>}
        </button>
        <button
          className={`nav-btn ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('stats');
            setActiveStage(null);
          }}
        >
          <BarChart3 size={20} />
          <span>الإحصائيات</span>
        </button>
      </nav>

      <main>
        {activeTab === 'map' && !activeStage && (
          <WorldMapView
            progress={progress}
            onPlayStage={(island, stage) => setActiveStage({ island, stage })}
            onToggleFreeExplore={() =>
              setProgress((prev) => ({ ...prev, freeExploreMode: !prev.freeExploreMode }))
            }
          />
        )}

        {activeTab === 'map' && activeStage && (
          <StagePlayerView
            key={activeStage.stage.id}
            island={activeStage.island}
            stage={activeStage.stage}
            onBackToMap={() => setActiveStage(null)}
            onRecordAnswer={(params) => setProgress((prev) => recordQuestionOutcome(prev, params))}
            onStageWin={(params) => setProgress((prev) => recordStageCompleted(prev, params))}
            onNextStage={
              findNextStage(activeStage.stage)
                ? () => {
                    const next = findNextStage(activeStage.stage);
                    if (next) setActiveStage(next);
                  }
                : undefined
            }
          />
        )}

        {activeTab === 'review' && (
          <ReviewView
            wrongWords={progress.wrongWords}
            onRecordReviewAnswer={(word, isCorrect) =>
              setProgress((prev) =>
                recordQuestionOutcome(prev, {
                  isCorrect,
                  wordItem: word,
                  labelAr: isCorrect ? `أتقن مراجعة "${word.word}"` : `لا يزال يتدرب على "${word.word}"`,
                  detailAr: `المعنى: ${word.arabic}`,
                  fromReview: true,
                })
              )
            }
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            progress={progress}
            onUpdateName={(childName) => setProgress((prev) => ({ ...prev, childName }))}
            onResetProgress={() => setProgress(resetProgress())}
          />
        )}
      </main>
    </div>
  );
}
