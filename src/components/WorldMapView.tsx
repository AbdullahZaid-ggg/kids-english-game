import { useState } from 'react';
import { Lock, Play, Star, Unlock, Volume2, BookOpen, CheckCircle2 } from 'lucide-react';
import { Island, ProgressState, StageDef } from '../types/game';
import { ISLANDS } from '../data/curriculum';
import { speakEnglish } from '../utils/speech';

interface WorldMapViewProps {
  progress: ProgressState;
  onPlayStage: (island: Island, stage: StageDef) => void;
  onToggleFreeExplore: () => void;
}

export function WorldMapView({ progress, onPlayStage, onToggleFreeExplore }: WorldMapViewProps) {
  const [selectedIslandId, setSelectedIslandId] = useState<string>(ISLANDS[0].id);
  const [showWordsPreview, setShowWordsPreview] = useState(false);

  const selectedIsland = ISLANDS.find((i) => i.id === selectedIslandId) || ISLANDS[0];

  // Ordered flat list of all stage IDs to compute sequential unlocking
  const allStageIds = ISLANDS.flatMap((isl) => isl.stages.map((s) => s.id));

  const isStageUnlocked = (stageId: string): boolean => {
    if (progress.freeExploreMode) return true;
    const idx = allStageIds.indexOf(stageId);
    if (idx <= 0) return true;
    return progress.completedStageIds.includes(allStageIds[idx - 1]);
  };

  const isIslandUnlocked = (island: Island): boolean => {
    if (progress.freeExploreMode) return true;
    return island.stages.some((s) => isStageUnlocked(s.id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Map Controls */}
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          padding: '14px 18px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>خريطة الجزر والمراحل (200 كلمة • صف 4 و 5)</h2>
          <p style={{ margin: '2px 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            10 جزر تعليمية، كل جزيرة تضم 20 كلمة و3 مراحل بألعاب متنوعة
          </p>
        </div>

        <button
          className={`btn ${progress.freeExploreMode ? 'btn-success' : 'btn-soft'}`}
          onClick={onToggleFreeExplore}
          title="افتح كل الجزر والمراحل للعب الحر"
        >
          {progress.freeExploreMode ? <Unlock size={17} /> : <Lock size={17} />}
          {progress.freeExploreMode ? 'الاستكشاف الحر: مفعل' : 'فتح كل المراحل'}
        </button>
      </div>

      {/* Clean 10-Island Grid */}
      <div className="island-grid">
        {ISLANDS.map((island) => {
          const unlocked = isIslandUnlocked(island);
          const isSelected = island.id === selectedIsland.id;
          const starsInIsland = island.stages.reduce((acc, s) => acc + (progress.stageStars[s.id] || 0), 0);
          const maxStars = island.stages.length * 3;
          const completedCount = island.stages.filter((s) => progress.completedStageIds.includes(s.id)).length;

          return (
            <button
              key={island.id}
              className={`island-node ${isSelected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`}
              style={{
                background: unlocked ? island.gradient : '#e2e8f0',
                color: unlocked ? '#fff' : '#64748b',
              }}
              onClick={() => {
                setSelectedIslandId(island.id);
                setShowWordsPreview(false);
              }}
            >
              <div style={{ fontSize: 30, lineHeight: 1 }}>{unlocked ? island.emoji : '🔒'}</div>
              <div style={{ fontWeight: 900, fontSize: '0.9rem', marginTop: 6 }}>
                {island.order}. {island.titleAr}
              </div>
              <div style={{ fontSize: '0.78rem', opacity: 0.92, marginTop: 3 }}>
                ⭐ {starsInIsland}/{maxStars} • {completedCount}/{island.stages.length}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Island Zone & Stages */}
      <div
        className="card"
        style={{
          borderColor: `${selectedIsland.themeColor}66`,
          borderWidth: 3,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                background: selectedIsland.gradient,
                display: 'grid',
                placeItems: 'center',
                fontSize: 34,
                color: '#fff',
              }}
            >
              {selectedIsland.emoji}
            </div>
            <div>
              <h2 style={{ margin: 0 }}>{selectedIsland.titleAr}</h2>
              <div className="en-text" style={{ fontWeight: 700, color: selectedIsland.themeColor }}>
                {selectedIsland.titleEn}
              </div>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{selectedIsland.descriptionAr}</div>
            </div>
          </div>

          <button
            className="btn btn-soft"
            onClick={() => setShowWordsPreview((v) => !v)}
          >
            <BookOpen size={17} />
            {showWordsPreview ? 'إخفاء كلمات الجزيرة' : 'معاينة كلمات الجزيرة (20)'}
          </button>
        </div>

        {/* Optional quick word & audio preview */}
        {showWordsPreview && (
          <div
            style={{
              background: '#f8fafc',
              borderRadius: 18,
              padding: 14,
              marginBottom: 18,
              border: '2px solid #e2e8f0',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
              gap: 10,
            }}
          >
            {selectedIsland.words.map((w) => (
              <div
                key={w.id}
                style={{
                  background: '#fff',
                  borderRadius: 14,
                  padding: '10px 12px',
                  border: '1px solid #cbd5e1',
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
                  <div style={{ fontSize: '0.86rem', fontWeight: 800 }}>{w.arabic}</div>
                </div>
                <button
                  className="btn btn-soft"
                  style={{ padding: '6px 9px' }}
                  onClick={() => speakEnglish(w.word, 0.85)}
                  title="استمع للنطق"
                >
                  <Volume2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 3 Stages inside the Island */}
        <div className="stages-grid">
          {selectedIsland.stages.map((stage, sIdx) => {
            const unlocked = isStageUnlocked(stage.id);
            const done = progress.completedStageIds.includes(stage.id);
            const stars = progress.stageStars[stage.id] || 0;

            return (
              <div
                key={stage.id}
                className={`stage-card ${stage.isBoss ? 'boss' : ''} ${!unlocked ? 'locked' : ''}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    style={{
                      background: stage.isBoss ? '#fef3c7' : '#eff6ff',
                      color: stage.isBoss ? '#92400e' : '#1d4ed8',
                      padding: '4px 12px',
                      borderRadius: 999,
                      fontWeight: 900,
                      fontSize: '0.82rem',
                    }}
                  >
                    {stage.isBoss ? '👑 مرحلة الزعيم' : `المرحلة ${sIdx + 1}`}
                  </span>

                  <div style={{ display: 'flex', gap: 3 }}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        size={18}
                        fill={n <= stars ? '#facc15' : 'none'}
                        color={n <= stars ? '#eab308' : '#cbd5e1'}
                      />
                    ))}
                  </div>
                </div>

                <div style={{ fontSize: 42, margin: '8px 0 4px' }}>{unlocked ? stage.icon : '🔒'}</div>
                <h3 style={{ margin: 0, fontSize: '1.12rem' }}>{stage.titleAr}</h3>
                <p style={{ margin: '4px 0 14px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {stage.subtitleAr}
                </p>

                <button
                  className={`btn ${done ? 'btn-success' : stage.isBoss ? 'btn-secondary' : 'btn-primary'}`}
                  style={{ width: '100%', marginTop: 'auto' }}
                  disabled={!unlocked}
                  onClick={() => onPlayStage(selectedIsland, stage)}
                >
                  {!unlocked ? (
                    <>
                      <Lock size={17} />
                      أكمل المرحلة السابقة أولاً
                    </>
                  ) : done ? (
                    <>
                      <CheckCircle2 size={17} />
                      العب مجدداً
                    </>
                  ) : (
                    <>
                      <Play size={17} />
                      ابدأ المرحلة!
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
