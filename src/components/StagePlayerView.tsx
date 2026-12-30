import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, Star, Trophy, Volume2 } from 'lucide-react';
import { AIExplanation, AIStatus, Island, SentenceItem, StageDef, WordItem } from '../types/game';
import { ALL_WORDS } from '../data/curriculum';
import { speakEnglish } from '../utils/speech';

interface StagePlayerViewProps {
  island: Island;
  stage: StageDef;
  aiStatus: AIStatus;
  onBackToMap: () => void;
  onRecordAnswer: (params: {
    isCorrect: boolean;
    wordItem?: WordItem;
    topicId?: string;
    labelAr: string;
    detailAr: string;
  }) => void;
  onStageWin: (params: {
    stageId: string;
    islandId: string;
    starsEarned: number;
    labelAr: string;
    detailAr: string;
    learnedWordIdsInStage: string[];
  }) => void;
  onNextStage?: () => void;
}

function pickDistractors(targetId: string, count = 3): WordItem[] {
  return ALL_WORDS.filter((w) => w.id !== targetId)
    .sort(() => Math.random() - 0.5)
    .slice(0, count);
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function maskWord(word: string): { display: string; missingChar: string; options: string[] } {
  const upper = word.toUpperCase();
  const idx = Math.min(upper.length - 2, Math.max(1, Math.floor(upper.length / 2)));
  const missingChar = upper[idx];
  const display = upper.slice(0, idx) + '_' + upper.slice(idx + 1);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((c) => c !== missingChar);
  const distractors = shuffleArr(alphabet).slice(0, 3);
  return {
    display,
    missingChar,
    options: shuffleArr([missingChar, ...distractors]),
  };
}

export function StagePlayerView({
  island,
  stage,
  aiStatus,
  onBackToMap,
  onRecordAnswer,
  onStageWin,
  onNextStage,
}: StagePlayerViewProps) {
  const stageWords = useMemo(
    () => island.words.slice(stage.wordSlice[0], stage.wordSlice[1]),
    [island, stage]
  );

  // Use 6 rounds for fast, fun pacing on word stages, or 5 sentences for boss stages
  const roundWords = useMemo(() => shuffleArr(stageWords).slice(0, 6), [stageWords]);
  const roundSentences: SentenceItem[] = useMemo(
    () => shuffleArr(island.sentences).slice(0, 5),
    [island]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [correctHits, setCorrectHits] = useState(0);
  const [combo, setCombo] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [stageFinished, setStageFinished] = useState(false);

  // AI Explain state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiExplain, setAiExplain] = useState<AIExplanation | null>(null);
  const [aiNote, setAiNote] = useState('');

  // Match Pairs state (5 pairs = 10 tiles)
  const matchSample = useMemo(() => shuffleArr(stageWords).slice(0, 5), [stageWords]);
  const [tiles, setTiles] = useState(() =>
    shuffleArr(
      matchSample.flatMap((w) => [
        { key: `en-${w.id}`, id: w.id, side: 'en' as const, label: w.word },
        { key: `ar-${w.id}`, id: w.id, side: 'ar' as const, label: w.arabic },
      ])
    )
  );
  const [pickedTile, setPickedTile] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchMistakes, setMatchMistakes] = useState(0);

  // Spell Tiles state
  const currentWord = roundWords[roundIdx] || stageWords[0];
  const [letterPool, setLetterPool] = useState<string[]>(() =>
    shuffleArr(currentWord.word.toUpperCase().split(''))
  );
  const [typedLetters, setTypedLetters] = useState<string[]>([]);
  const [spellDone, setSpellDone] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Sentence Build state
  const currentSentence = roundSentences[roundIdx] || island.sentences[0];
  const sentenceTokens = useMemo(
    () => currentSentence.en.replace(/[.!?]/g, '').split(/\s+/).filter(Boolean),
    [currentSentence]
  );
  const [wordPool, setWordPool] = useState<string[]>(() => shuffleArr(sentenceTokens));
  const [pickedTokens, setPickedTokens] = useState<string[]>([]);
  const [buildDone, setBuildDone] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Options for multiple-choice mechanics
  const choiceOptions = useMemo(() => {
    if (stage.mechanic === 'audio-pop') {
      const dist = pickDistractors(currentWord.id, 3);
      return shuffleArr([currentWord, ...dist]);
    }
    if (stage.mechanic === 'speed-meaning') {
      const dist = pickDistractors(currentWord.id, 3).map((w) => w.arabic);
      return shuffleArr([currentWord.arabic, ...dist]);
    }
    if (stage.mechanic === 'sentence-bridge') {
      const focus =
        island.words.find((w) => w.word.toLowerCase() === currentSentence.focusWord.toLowerCase()) ||
        island.words[0];
      const dist = pickDistractors(focus.id, 3).map((w) => w.word);
      return {
        focus,
        blanked: currentSentence.en.replace(new RegExp(`\\b${focus.word}\\b`, 'i'), '_____'),
        options: shuffleArr([focus.word, ...dist]),
      };
    }
    return [];
  }, [stage.mechanic, currentWord, currentSentence, island.words]);

  const missingData = useMemo(() => maskWord(currentWord.word), [currentWord]);

  // Reset per-round inputs when roundIdx changes
  useEffect(() => {
    setSelectedChoice(null);
    setAiExplain(null);
    setAiNote('');
    if (stage.mechanic === 'spell-tiles' && currentWord) {
      setLetterPool(shuffleArr(currentWord.word.toUpperCase().split('')));
      setTypedLetters([]);
      setSpellDone('idle');
    }
    if (stage.mechanic === 'sentence-build' && currentSentence) {
      const toks = currentSentence.en.replace(/[.!?]/g, '').split(/\s+/).filter(Boolean);
      setWordPool(shuffleArr(toks));
      setPickedTokens([]);
      setBuildDone('idle');
    }
  }, [roundIdx, stage.mechanic, currentWord, currentSentence]);

  const totalRounds =
    stage.mechanic === 'match-pairs'
      ? matchSample.length
      : stage.mechanic === 'sentence-bridge' || stage.mechanic === 'sentence-build'
      ? roundSentences.length
      : roundWords.length;

  const finishStage = (finalCorrect: number, total: number) => {
    const ratio = total > 0 ? finalCorrect / total : 1;
    const starsEarned = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
    setStageFinished(true);
    onStageWin({
      stageId: stage.id,
      islandId: island.id,
      starsEarned,
      labelAr: `أنهى مرحلة "${stage.titleAr}"`,
      detailAr: `${island.titleAr} — ${starsEarned} نجوم`,
      learnedWordIdsInStage: stageWords.map((w) => w.id),
    });
  };

  const advanceRound = () => {
    if (roundIdx + 1 >= totalRounds) {
      finishStage(correctHits, totalRounds);
    } else {
      setRoundIdx((i) => i + 1);
    }
  };

  const askAIExplain = async (item: string, userAnswer: string, correctAnswer: string) => {
    if (!aiStatus.aiEnabled) {
      setAiNote(`المساعد الذكي غير مفعل حالياً. الإجابة الصحيحة هي "${correctAnswer}".`);
      return;
    }
    setAiLoading(true);
    setAiNote('');
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item, userAnswer, correctAnswer, level: 2 }),
      });
      const json = await res.json();
      if (json.ok && json.data) setAiExplain(json.data);
      else setAiNote(json.error || 'تعذر شرح الخطأ الآن.');
    } catch {
      setAiNote('تعذر الاتصال بالخادم المحلي.');
    } finally {
      setAiLoading(false);
    }
  };

  // Match Pairs handler
  const handleTileClick = (idx: number) => {
    const tile = tiles[idx];
    if (matchedIds.includes(tile.id) || pickedTile === idx) return;
    if (tile.side === 'en') {
      const w = matchSample.find((x) => x.id === tile.id);
      if (w) speakEnglish(w.word, 0.88);
    }
    if (pickedTile === null) {
      setPickedTile(idx);
      return;
    }
    const first = tiles[pickedTile];
    if (first.id === tile.id && first.side !== tile.side) {
      const nextMatched = [...matchedIds, tile.id];
      setMatchedIds(nextMatched);
      setPickedTile(null);
      setCombo((c) => c + 1);
      const w = matchSample.find((x) => x.id === tile.id);
      onRecordAnswer({
        isCorrect: true,
        wordItem: w,
        topicId: island.id,
        labelAr: `طابق كلمة "${w?.word}"`,
        detailAr: w?.arabic || '',
      });
      if (nextMatched.length === matchSample.length) {
        const scoreCount = Math.max(1, matchSample.length - Math.floor(matchMistakes / 2));
        finishStage(scoreCount, matchSample.length);
      }
    } else {
      setMatchMistakes((m) => m + 1);
      setCombo(0);
      setTimeout(() => setPickedTile(null), 420);
    }
  };

  if (stageFinished) {
    const ratio =
      stage.mechanic === 'match-pairs'
        ? Math.max(1, matchSample.length - Math.floor(matchMistakes / 2)) / matchSample.length
        : correctHits / totalRounds;
    const starsEarned = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;

    return (
      <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
        <div style={{ fontSize: 68 }}>🏆</div>
        <h2 style={{ margin: '8px 0' }}>أحسنت! أنهيت المرحلة بنجاح!</h2>
        <p style={{ color: 'var(--text-muted)', fontWeight: 700 }}>
          {island.titleAr} — {stage.titleAr}
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, margin: '18px 0' }}>
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              size={44}
              fill={n <= starsEarned ? '#facc15' : 'none'}
              color={n <= starsEarned ? '#eab308' : '#cbd5e1'}
            />
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
          <button className="btn btn-soft" onClick={onBackToMap}>
            <ArrowRight size={18} />
            العودة لخريطة الجزر
          </button>
          {onNextStage && (
            <button className="btn btn-primary" onClick={onNextStage}>
              <Trophy size={18} />
              المرحلة التالية!
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Stage Top Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 16,
          paddingBottom: 12,
          borderBottom: '2px solid #f1f5f9',
        }}
      >
        <button className="btn btn-soft" onClick={onBackToMap}>
          <ArrowRight size={17} />
          خريطة الجزر
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>
            {stage.icon} {stage.titleAr}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            {island.titleAr} •{' '}
            {stage.mechanic === 'match-pairs'
              ? `${matchedIds.length} / ${matchSample.length} أزواج`
              : `التحدي ${roundIdx + 1} من ${totalRounds}`}
          </div>
        </div>

        <div
          style={{
            background: '#fef3c7',
            color: '#92400e',
            padding: '6px 14px',
            borderRadius: 999,
            fontWeight: 900,
          }}
        >
          🔥 سلسلة: {combo}
        </div>
      </div>

      {/* MECHANIC 1: Audio Pop */}
      {stage.mechanic === 'audio-pop' && Array.isArray(choiceOptions) && (
        <div style={{ textAlign: 'center' }}>
          <h3>استمع للكلمة الإنجليزية ثم اختر البطاقة المطابقة!</h3>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 16 }}>
            <button className="btn btn-primary" onClick={() => speakEnglish(currentWord.word, 0.88)}>
              <Volume2 size={20} />
              اسمع الكلمة
            </button>
            <button className="btn btn-soft" onClick={() => speakEnglish(currentWord.word, 0.6)}>
              🐢 بطيء
            </button>
          </div>

          <div className="options-grid">
            {(choiceOptions as WordItem[]).map((opt) => {
              let cls = 'option-btn';
              if (selectedChoice) {
                if (opt.id === currentWord.id) cls += ' correct';
                else if (opt.id === selectedChoice) cls += ' wrong';
              }
              return (
                <button
                  key={opt.id}
                  className={cls}
                  disabled={!!selectedChoice}
                  onClick={() => {
                    setSelectedChoice(opt.id);
                    const ok = opt.id === currentWord.id;
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                    } else {
                      setCombo(0);
                    }
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: currentWord,
                      topicId: island.id,
                      labelAr: ok ? `اصطاد كلمة "${currentWord.word}"` : `أخطأ في صيد "${currentWord.word}"`,
                      detailAr: `${currentWord.word} = ${currentWord.arabic}`,
                    });
                  }}
                >
                  <div className="en-text" style={{ fontSize: '1.25rem', color: '#1d4ed8' }}>
                    {opt.word}
                  </div>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{opt.arabic}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MECHANIC 2: Match Pairs */}
      {stage.mechanic === 'match-pairs' && (
        <div>
          <p style={{ textAlign: 'center', fontWeight: 800, marginTop: 0 }}>
            اضغط على الكلمة الإنجليزية ثم اضغط على معناها العربي!
          </p>
          <div className="memory-grid">
            {tiles.map((t, idx) => {
              const isMatched = matchedIds.includes(t.id);
              const isSelected = pickedTile === idx;
              return (
                <button
                  key={t.key}
                  className={`memory-tile ${isMatched ? 'matched' : ''} ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleTileClick(idx)}
                >
                  <span className={t.side === 'en' ? 'en-text' : ''}>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MECHANIC 3: Speed Meaning */}
      {stage.mechanic === 'speed-meaning' && Array.isArray(choiceOptions) && (
        <div style={{ textAlign: 'center' }}>
          <div className="en-text" style={{ fontSize: '2.2rem', fontWeight: 700, color: '#1d4ed8', marginTop: 8 }}>
            {currentWord.word}
          </div>
          <div className="en-text" style={{ color: 'var(--text-muted)', margin: '4px 0 4px' }}>
            {currentWord.exampleEn}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 10 }}>
            {currentWord.exampleAr}
          </div>
          <button className="btn btn-primary" onClick={() => speakEnglish(currentWord.word, 0.9)}>
            <Volume2 size={18} />
            نطق الكلمة
          </button>

          <div className="options-grid">
            {(choiceOptions as string[]).map((opt) => {
              let cls = 'option-btn';
              if (selectedChoice) {
                if (opt === currentWord.arabic) cls += ' correct';
                else if (opt === selectedChoice) cls += ' wrong';
              }
              return (
                <button
                  key={opt}
                  className={cls}
                  disabled={!!selectedChoice}
                  onClick={() => {
                    setSelectedChoice(opt);
                    const ok = opt === currentWord.arabic;
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                    } else {
                      setCombo(0);
                    }
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: currentWord,
                      topicId: island.id,
                      labelAr: ok ? `أصاب معنى "${currentWord.word}"` : `أخطأ في معنى "${currentWord.word}"`,
                      detailAr: `اختار: ${opt} (الصحيح: ${currentWord.arabic})`,
                    });
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MECHANIC 4: Missing Letter */}
      {stage.mechanic === 'missing-letter' && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 900, fontSize: '1.35rem', margin: '8px 0 10px' }}>{currentWord.arabic}</div>
          <div
            className="en-text"
            style={{
              fontSize: '2.3rem',
              fontWeight: 700,
              letterSpacing: 6,
              color: '#1d4ed8',
              background: '#eff6ff',
              display: 'inline-block',
              padding: '10px 24px',
              borderRadius: 18,
              marginBottom: 12,
            }}
          >
            {selectedChoice === missingData.missingChar ? currentWord.word.toUpperCase() : missingData.display}
          </div>
          <div>
            <button className="btn btn-primary" onClick={() => speakEnglish(currentWord.word, 0.82)}>
              <Volume2 size={18} />
              اسمع الكلمة
            </button>
          </div>
          <p style={{ fontWeight: 800 }}>اختر الحرف الناقص:</p>
          <div className="options-grid">
            {missingData.options.map((ch) => {
              let cls = 'option-btn en-text';
              if (selectedChoice) {
                if (ch === missingData.missingChar) cls += ' correct';
                else if (ch === selectedChoice) cls += ' wrong';
              }
              return (
                <button
                  key={ch}
                  className={cls}
                  disabled={!!selectedChoice}
                  onClick={() => {
                    setSelectedChoice(ch);
                    const ok = ch === missingData.missingChar;
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                    } else {
                      setCombo(0);
                    }
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: currentWord,
                      topicId: island.id,
                      labelAr: ok ? `أكمل حرف "${currentWord.word}"` : `أخطأ في حرف "${currentWord.word}"`,
                      detailAr: `الحرف الناقص: ${missingData.missingChar}`,
                    });
                  }}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MECHANIC 5: Spell Tiles */}
      {stage.mechanic === 'spell-tiles' && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontWeight: 900, fontSize: '1.35rem', margin: '8px 0 10px' }}>{currentWord.arabic}</div>
          <button className="btn btn-primary" onClick={() => speakEnglish(currentWord.word, 0.78)}>
            <Volume2 size={18} />
            اسمع الكلمة
          </button>

          <div
            className="en-text"
            style={{
              minHeight: 60,
              background: '#f8fafc',
              border: '2px dashed #94a3b8',
              borderRadius: 16,
              padding: 12,
              margin: '14px 0',
              display: 'flex',
              justifyContent: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            {typedLetters.length === 0 ? (
              <span style={{ color: 'var(--text-muted)', fontFamily: 'Cairo, sans-serif', direction: 'rtl' }}>
                اضغط على الحروف بالترتيب...
              </span>
            ) : (
              typedLetters.map((ch, i) => (
                <button
                  key={`${ch}-${i}`}
                  className="btn btn-primary"
                  style={{ minWidth: 44, padding: '8px 10px' }}
                  onClick={() => {
                    if (spellDone !== 'idle') return;
                    setTypedLetters(typedLetters.filter((_, idx) => idx !== i));
                    setLetterPool([...letterPool, ch]);
                  }}
                >
                  {ch}
                </button>
              ))
            )}
          </div>

          <div className="en-text" style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
            {letterPool.map((ch, i) => (
              <button
                key={`${ch}-${i}`}
                className="btn btn-soft"
                style={{ minWidth: 46, fontSize: '1.1rem' }}
                onClick={() => {
                  if (spellDone !== 'idle') return;
                  const nextTyped = [...typedLetters, ch];
                  const nextPool = letterPool.filter((_, idx) => idx !== i);
                  setTypedLetters(nextTyped);
                  setLetterPool(nextPool);
                  if (nextPool.length === 0) {
                    const formed = nextTyped.join('');
                    const ok = formed === currentWord.word.toUpperCase();
                    setSpellDone(ok ? 'correct' : 'wrong');
                    setSelectedChoice(formed);
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                      speakEnglish(currentWord.word, 0.88);
                    } else {
                      setCombo(0);
                    }
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: currentWord,
                      topicId: island.id,
                      labelAr: ok ? `هجّى "${currentWord.word}"` : `أخطأ في تهجئة "${currentWord.word}"`,
                      detailAr: `كتب: ${formed}`,
                    });
                  }
                }}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MECHANIC 6: Sentence Bridge (Fill in the blank) */}
      {stage.mechanic === 'sentence-bridge' && !Array.isArray(choiceOptions) && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontWeight: 900, fontSize: '1.1rem', margin: '6px 0 4px' }}>
            أكمل الجملة الإنجليزية:
          </p>
          <p style={{ color: '#1d4ed8', fontWeight: 800, margin: '0 0 12px' }}>
            الترجمة: {currentSentence.ar}
          </p>
          <div
            className="en-text"
            style={{
              background: '#eff6ff',
              borderRadius: 18,
              padding: 16,
              fontSize: '1.35rem',
              fontWeight: 700,
              color: '#1e3a8a',
              marginBottom: 12,
            }}
          >
            {choiceOptions.blanked}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => speakEnglish(currentSentence.en, 1.05)}>
              <Volume2 size={18} />
              صوت سريع
            </button>
            <button className="btn btn-soft" onClick={() => speakEnglish(currentSentence.en, 0.6)}>
              🐢 صوت بطيء
            </button>
          </div>

          <div className="options-grid">
            {choiceOptions.options.map((opt) => {
              let cls = 'option-btn en-text';
              if (selectedChoice) {
                if (opt === choiceOptions.focus.word) cls += ' correct';
                else if (opt === selectedChoice) cls += ' wrong';
              }
              return (
                <button
                  key={opt}
                  className={cls}
                  disabled={!!selectedChoice}
                  onClick={() => {
                    setSelectedChoice(opt);
                    const ok = opt === choiceOptions.focus.word;
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                    } else {
                      setCombo(0);
                    }
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: choiceOptions.focus,
                      topicId: island.id,
                      labelAr: ok ? `أكمل جملة "${choiceOptions.focus.word}"` : `أخطأ في جملة "${choiceOptions.focus.word}"`,
                      detailAr: currentSentence.en,
                    });
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MECHANIC 7: Sentence Build (Word Scramble) */}
      {stage.mechanic === 'sentence-build' && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontWeight: 900, fontSize: '1.1rem', margin: '6px 0 4px' }}>
            رتّب الكلمات لتكوين الجملة:
          </p>
          <p style={{ color: '#6d28d9', fontWeight: 800, margin: '0 0 12px' }}>
            الترجمة: {currentSentence.ar}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <button className="btn btn-primary" onClick={() => speakEnglish(currentSentence.en, 1.05)}>
              <Volume2 size={17} />
              صوت سريع
            </button>
            <button className="btn btn-soft" onClick={() => speakEnglish(currentSentence.en, 0.6)}>
              🐢 صوت بطيء
            </button>
            <button
              className="btn btn-soft"
              onClick={() => {
                setWordPool(shuffleArr(sentenceTokens));
                setPickedTokens([]);
                setBuildDone('idle');
              }}
            >
              <RotateCcw size={16} />
              إعادة
            </button>
          </div>

          <div
            className="en-text"
            style={{
              minHeight: 62,
              background: '#f5f3ff',
              border: '2px dashed #a78bfa',
              borderRadius: 16,
              padding: 12,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 8,
              marginBottom: 12,
            }}
          >
            {pickedTokens.map((tok, i) => (
              <button
                key={`${tok}-${i}`}
                className="btn btn-purple"
                style={{ padding: '7px 12px' }}
                onClick={() => {
                  if (buildDone !== 'idle') return;
                  setPickedTokens(pickedTokens.filter((_, idx) => idx !== i));
                  setWordPool([...wordPool, tok]);
                }}
              >
                {tok}
              </button>
            ))}
          </div>

          <div className="en-text" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {wordPool.map((tok, i) => (
              <button
                key={`${tok}-${i}`}
                className="btn btn-soft"
                onClick={() => {
                  if (buildDone !== 'idle') return;
                  const nextPicked = [...pickedTokens, tok];
                  const nextPool = wordPool.filter((_, idx) => idx !== i);
                  setPickedTokens(nextPicked);
                  setWordPool(nextPool);
                  if (nextPool.length === 0) {
                    const ok = nextPicked.join(' ').toLowerCase() === sentenceTokens.join(' ').toLowerCase();
                    setBuildDone(ok ? 'correct' : 'wrong');
                    setSelectedChoice(nextPicked.join(' '));
                    if (ok) {
                      setCorrectHits((c) => c + 1);
                      setCombo((c) => c + 1);
                      speakEnglish(currentSentence.en, 0.88);
                    } else {
                      setCombo(0);
                    }
                    const focus =
                      island.words.find((w) => w.word.toLowerCase() === currentSentence.focusWord.toLowerCase()) ||
                      island.words[0];
                    onRecordAnswer({
                      isCorrect: ok,
                      wordItem: focus,
                      topicId: island.id,
                      labelAr: ok ? 'رتّب الجملة بنجاح' : 'أخطأ في ترتيب الجملة',
                      detailAr: currentSentence.en,
                    });
                  }
                }}
              >
                {tok}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Feedback & Next Button for round-based stages */}
      {selectedChoice && stage.mechanic !== 'match-pairs' && (
        <div style={{ marginTop: 18 }}>
          {(stage.mechanic === 'audio-pop' && selectedChoice === currentWord.id) ||
          (stage.mechanic === 'speed-meaning' && selectedChoice === currentWord.arabic) ||
          (stage.mechanic === 'missing-letter' && selectedChoice === missingData.missingChar) ||
          (stage.mechanic === 'spell-tiles' && spellDone === 'correct') ||
          (stage.mechanic === 'sentence-bridge' &&
            !Array.isArray(choiceOptions) &&
            selectedChoice === choiceOptions.focus.word) ||
          (stage.mechanic === 'sentence-build' && buildDone === 'correct') ? (
            <div className="alert-box alert-success">
              <span>🎉</span>
              <span>ممتاز! إجابة صحيحة (+15 نقطة ونجمة ⭐)</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="alert-box alert-warning">
                <span>💪</span>
                <span>
                  الإجابة الصحيحة هي:{' '}
                  <strong className="en-text">
                    {stage.mechanic === 'sentence-build'
                      ? currentSentence.en
                      : stage.mechanic === 'sentence-bridge' && !Array.isArray(choiceOptions)
                      ? choiceOptions.focus.word
                      : stage.mechanic === 'speed-meaning'
                      ? currentWord.arabic
                      : currentWord.word}
                  </strong>
                </span>
              </div>
              <div>
                <button
                  className="btn btn-purple"
                  disabled={aiLoading}
                  onClick={() =>
                    askAIExplain(
                      stage.mechanic.startsWith('sentence') ? currentSentence.en : currentWord.word,
                      selectedChoice,
                      stage.mechanic === 'speed-meaning'
                        ? currentWord.arabic
                        : stage.mechanic === 'sentence-build'
                        ? currentSentence.en
                        : currentWord.word
                    )
                  }
                >
                  <Sparkles size={16} />
                  {aiLoading ? 'كيمو يكتب الشرح...' : 'اشرح لي الخطأ يا كيمو 🤖'}
                </button>
              </div>
              {aiExplain && (
                <div className="alert-box alert-info" style={{ flexDirection: 'column' }}>
                  <strong>{aiExplain.encouragement}</strong>
                  <span>{aiExplain.explanationAr}</span>
                  <span className="en-text">{aiExplain.tipEn}</span>
                </div>
              )}
              {aiNote && (
                <div className="alert-box alert-info">
                  <span>ℹ️</span>
                  <span>{aiNote}</span>
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
            <button className="btn btn-primary" onClick={advanceRound}>
              {roundIdx + 1 >= totalRounds ? 'إنهاء المرحلة 🏆' : 'التحدي التالي ⬅️'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
