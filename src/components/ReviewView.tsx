import { useState } from 'react';
import { Volume2, CheckCircle2, RefreshCw } from 'lucide-react';
import { WordItem, WrongWordEntry } from '../types/game';
import { ALL_WORDS } from '../data/curriculum';
import { speakEnglish } from '../utils/speech';

interface ReviewViewProps {
  wrongWords: WrongWordEntry[];
  onRecordReviewAnswer: (word: WordItem, isCorrect: boolean) => void;
}

export function ReviewView({ wrongWords, onRecordReviewAnswer }: ReviewViewProps) {
  const [quizIndex, setQuizIndex] = useState(0);
  const [practicing, setPracticing] = useState(false);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);

  const currentWrong = wrongWords[quizIndex] || wrongWords[0];

  const buildOptions = (target: WrongWordEntry): string[] => {
    const distractors = ALL_WORDS.filter((w) => w.id !== target.wordId)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((w) => w.arabic);
    return [target.arabic, ...distractors].sort(() => Math.random() - 0.5);
  };

  const [options, setOptions] = useState<string[]>(() => (currentWrong ? buildOptions(currentWrong) : []));

  const startPractice = () => {
    if (wrongWords.length === 0) return;
    setQuizIndex(0);
    setSelectedOpt(null);
    setOptions(buildOptions(wrongWords[0]));
    setPracticing(true);
  };

  const handleChoose = (opt: string) => {
    if (selectedOpt || !currentWrong) return;
    setSelectedOpt(opt);
    const isCorrect = opt === currentWrong.arabic;
    const asWordItem: WordItem = {
      id: currentWrong.wordId,
      word: currentWrong.word,
      arabic: currentWrong.arabic,
      phonetic: currentWrong.phonetic,
      emoji: currentWrong.emoji,
      exampleEn: currentWrong.exampleEn,
      exampleAr: currentWrong.exampleAr,
    };
    onRecordReviewAnswer(asWordItem, isCorrect);
  };

  const nextQuestion = () => {
    if (wrongWords.length === 0) {
      setPracticing(false);
      return;
    }
    const nextIdx = quizIndex % wrongWords.length;
    setQuizIndex(nextIdx);
    setSelectedOpt(null);
    setOptions(buildOptions(wrongWords[nextIdx]));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0 }}>🔁 مراجعة الكلمات الخاطئة</h2>
            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)' }}>
              أي كلمة تخطئ فيها تظهر هنا لتتدرب عليها حتى تتقنها وتختفي من القائمة!
            </p>
          </div>
          {wrongWords.length > 0 && !practicing && (
            <button className="btn btn-primary" onClick={startPractice}>
              <RefreshCw size={18} />
              ابدأ اختبار المراجعة ({wrongWords.length})
            </button>
          )}
        </div>

        {wrongWords.length === 0 ? (
          <div className="alert-box alert-success" style={{ marginTop: 18 }}>
            <span>🎉</span>
            <span>رائع! لا توجد لديك كلمات خاطئة للمراجعة حالياً. استمر في اللعب والتعلم!</span>
          </div>
        ) : practicing && currentWrong ? (
          <div
            style={{
              marginTop: 18,
              background: '#f8fafc',
              borderRadius: 22,
              padding: 20,
              border: '3px solid #93c5fd',
              textAlign: 'center',
            }}
          >
            <div className="en-text" style={{ fontSize: '2.1rem', fontWeight: 700, color: '#1d4ed8' }}>
              {currentWrong.word}
            </div>
            <button
              className="btn btn-soft"
              style={{ marginTop: 8 }}
              onClick={() => speakEnglish(currentWrong.word, 0.85)}
            >
              <Volume2 size={17} />
              استمع للكلمة
            </button>

            <p style={{ fontWeight: 800, marginTop: 14 }}>ما معنى هذه الكلمة بالعربية؟</p>
            <div className="options-grid">
              {options.map((opt) => {
                let cls = 'option-btn';
                if (selectedOpt) {
                  if (opt === currentWrong.arabic) cls += ' correct';
                  else if (opt === selectedOpt) cls += ' wrong';
                }
                return (
                  <button key={opt} className={cls} onClick={() => handleChoose(opt)} disabled={!!selectedOpt}>
                    {opt}
                  </button>
                );
              })}
            </div>

            {selectedOpt && (
              <div style={{ marginTop: 16 }}>
                {selectedOpt === currentWrong.arabic ? (
                  <div className="alert-box alert-success" style={{ marginBottom: 12 }}>
                    <CheckCircle2 size={20} />
                    <span>ممتاز! أتقنت الكلمة وتمت إزالتها من قائمة الأخطاء (+15 نقطة ⭐)</span>
                  </div>
                ) : (
                  <div className="alert-box alert-warning" style={{ marginBottom: 12 }}>
                    <span>💡</span>
                    <span>
                      المعنى الصحيح لكلمة <strong className="en-text">{currentWrong.word}</strong> هو:{' '}
                      <strong>{currentWrong.arabic}</strong>
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                  <button className="btn btn-primary" onClick={nextQuestion}>
                    التالي
                  </button>
                  <button className="btn btn-soft" onClick={() => setPracticing(false)}>
                    إنهاء المراجعة
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
            {wrongWords.map((w) => (
              <div
                key={w.wordId}
                style={{
                  background: '#fff7ed',
                  border: '2px solid #fed7aa',
                  borderRadius: 18,
                  padding: 14,
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong className="en-text" style={{ fontSize: '1.25rem', color: '#1d4ed8' }}>
                        {w.word}
                      </strong>
                      <span style={{ color: '#64748b', fontSize: '0.9rem' }}>({w.phonetic})</span>
                    </div>
                    <div style={{ fontWeight: 800 }}>المعنى: {w.arabic}</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      <span className="en-text">{w.exampleEn}</span> — {w.exampleAr}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      background: '#fee2e2',
                      color: '#991b1b',
                      padding: '4px 10px',
                      borderRadius: 999,
                      fontWeight: 800,
                      fontSize: '0.82rem',
                    }}
                  >
                    أخطأت {w.wrongCount} مرة
                  </span>
                  <button className="btn btn-primary" onClick={() => speakEnglish(w.word, 0.85)}>
                    <Volume2 size={16} />
                    نطق
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
