import { ActivityEntry, DailyStat, LevelNumber, ProgressState, WordItem } from '../types/game';

const STORAGE_KEY = 'kids_english_adventure_v1';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyDailyStat(date: string): DailyStat {
  return {
    date,
    secondsSpent: 0,
    wordsLearned: [],
    sentencesPracticed: [],
    correctCount: 0,
    wrongCount: 0,
    quizzesCompleted: 0,
    gamesWon: 0,
    starsEarned: 0,
    activities: [],
  };
}

export function getInitialProgress(): ProgressState {
  const today = getTodayKey();
  return {
    childName: 'بطل الإنجليزية',
    points: 0,
    stars: 0,
    selectedLevel: 1,
    learnedWordIds: [],
    learnedSentenceIds: [],
    completedTopicIds: [],
    completedStageIds: [],
    stageStars: {},
    freeExploreMode: false,
    wrongWords: [],
    dailyStats: {
      [today]: createEmptyDailyStat(today),
    },
    lastActiveDate: today,
    streakDays: 1,
  };
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialProgress();
    const parsed = JSON.parse(raw) as ProgressState;
    const today = getTodayKey();
    const dailyStats = parsed.dailyStats || {};
    if (!dailyStats[today]) {
      dailyStats[today] = createEmptyDailyStat(today);
    }

    let streakDays = parsed.streakDays || 1;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const prev = new Date(`${parsed.lastActiveDate}T00:00:00`);
      const curr = new Date(`${today}T00:00:00`);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    return {
      ...getInitialProgress(),
      ...parsed,
      dailyStats,
      lastActiveDate: today,
      streakDays,
    };
  } catch {
    return getInitialProgress();
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetProgress(): ProgressState {
  const fresh = getInitialProgress();
  saveProgress(fresh);
  return fresh;
}

export function getPlayerRank(points: number): { rankTitle: string; rankLevel: number; nextThreshold: number; progressPct: number } {
  const rankLevel = Math.floor(points / 100) + 1;
  const nextThreshold = rankLevel * 100;
  const progressPct = Math.min(100, points % 100);
  const titles = [
    'مكتشف صغير 🌱',
    'قارئ نشيط 📖',
    'نجم الكلمات ⭐',
    'فارس الجمل 🚀',
    'بطل الإنجليزية 🏆',
    'عبقري اللغات 👑',
  ];
  const rankTitle = titles[Math.min(titles.length - 1, rankLevel - 1)];
  return { rankTitle, rankLevel, nextThreshold, progressPct };
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ensureToday(state: ProgressState): { today: string; stat: DailyStat } {
  const today = getTodayKey();
  const existing = state.dailyStats[today] || createEmptyDailyStat(today);
  return { today, stat: { ...existing, activities: [...existing.activities] } };
}

function pushActivity(stat: DailyStat, entry: Omit<ActivityEntry, 'id' | 'time'>): DailyStat {
  const nextEntry: ActivityEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: nowTimeLabel(),
    ...entry,
  };
  return {
    ...stat,
    activities: [nextEntry, ...stat.activities].slice(0, 40),
  };
}

export function recordWordLearned(state: ProgressState, word: WordItem): ProgressState {
  const { today, stat } = ensureToday(state);
  const alreadyLearned = state.learnedWordIds.includes(word.id);
  const learnedWordIds = alreadyLearned ? state.learnedWordIds : [...state.learnedWordIds, word.id];
  const wordsLearnedToday = stat.wordsLearned.includes(word.id)
    ? stat.wordsLearned
    : [...stat.wordsLearned, word.id];

  const pointsGain = alreadyLearned ? 2 : 10;
  const starsGain = alreadyLearned ? 0 : 1;

  const updatedStat = pushActivity(
    {
      ...stat,
      wordsLearned: wordsLearnedToday,
      starsEarned: stat.starsEarned + starsGain,
    },
    {
      type: 'flashcard',
      labelAr: `تعلّم كلمة "${word.word}"`,
      detailAr: `المعنى: ${word.arabic}`,
      isSuccess: true,
    }
  );

  return {
    ...state,
    points: state.points + pointsGain,
    stars: state.stars + starsGain,
    learnedWordIds,
    dailyStats: { ...state.dailyStats, [today]: updatedStat },
  };
}

export function recordSentencePracticed(state: ProgressState, sentenceId: string, en: string): ProgressState {
  const { today, stat } = ensureToday(state);
  const alreadyLearned = state.learnedSentenceIds.includes(sentenceId);
  const learnedSentenceIds = alreadyLearned ? state.learnedSentenceIds : [...state.learnedSentenceIds, sentenceId];
  const sentencesToday = stat.sentencesPracticed.includes(sentenceId)
    ? stat.sentencesPracticed
    : [...stat.sentencesPracticed, sentenceId];

  const pointsGain = alreadyLearned ? 3 : 12;
  const starsGain = alreadyLearned ? 0 : 1;

  const updatedStat = pushActivity(
    {
      ...stat,
      sentencesPracticed: sentencesToday,
      starsEarned: stat.starsEarned + starsGain,
    },
    {
      type: 'sentence',
      labelAr: 'تدرّب على جملة',
      detailAr: en,
      isSuccess: true,
    }
  );

  return {
    ...state,
    points: state.points + pointsGain,
    stars: state.stars + starsGain,
    learnedSentenceIds,
    dailyStats: { ...state.dailyStats, [today]: updatedStat },
  };
}

export function recordQuestionOutcome(
  state: ProgressState,
  params: {
    isCorrect: boolean;
    wordItem?: WordItem;
    topicId?: string;
    labelAr: string;
    detailAr: string;
    fromReview?: boolean;
  }
): ProgressState {
  const { today, stat } = ensureToday(state);
  let wrongWords = [...state.wrongWords];

  if (!params.isCorrect && params.wordItem) {
    const idx = wrongWords.findIndex((w) => w.wordId === params.wordItem!.id);
    if (idx >= 0) {
      wrongWords[idx] = {
        ...wrongWords[idx],
        wrongCount: wrongWords[idx].wrongCount + 1,
        lastWrongAt: new Date().toISOString(),
      };
    } else {
      wrongWords.unshift({
        wordId: params.wordItem.id,
        word: params.wordItem.word,
        arabic: params.wordItem.arabic,
        phonetic: params.wordItem.phonetic,
        emoji: params.wordItem.emoji,
        exampleEn: params.wordItem.exampleEn,
        exampleAr: params.wordItem.exampleAr,
        topicId: params.topicId || 'general',
        wrongCount: 1,
        lastWrongAt: new Date().toISOString(),
      });
    }
  } else if (params.isCorrect && params.fromReview && params.wordItem) {
    wrongWords = wrongWords.filter((w) => w.wordId !== params.wordItem!.id);
  }

  const pointsGain = params.isCorrect ? 15 : 0;
  const starsGain = params.isCorrect ? 1 : 0;

  const updatedStat = pushActivity(
    {
      ...stat,
      correctCount: stat.correctCount + (params.isCorrect ? 1 : 0),
      wrongCount: stat.wrongCount + (params.isCorrect ? 0 : 1),
      starsEarned: stat.starsEarned + starsGain,
    },
    {
      type: params.fromReview ? 'review' : 'quiz',
      labelAr: params.labelAr,
      detailAr: params.detailAr,
      isSuccess: params.isCorrect,
    }
  );

  return {
    ...state,
    points: state.points + pointsGain,
    stars: state.stars + starsGain,
    wrongWords,
    dailyStats: { ...state.dailyStats, [today]: updatedStat },
  };
}

export function recordActivityCompleted(
  state: ProgressState,
  params: {
    kind: 'quiz' | 'game' | 'ai';
    topicId?: string;
    labelAr: string;
    detailAr: string;
    bonusPoints?: number;
    bonusStars?: number;
  }
): ProgressState {
  const { today, stat } = ensureToday(state);
  const completedTopicIds =
    params.topicId && !state.completedTopicIds.includes(params.topicId)
      ? [...state.completedTopicIds, params.topicId]
      : state.completedTopicIds;

  const bonusPoints = params.bonusPoints ?? 20;
  const bonusStars = params.bonusStars ?? 2;

  const updatedStat = pushActivity(
    {
      ...stat,
      quizzesCompleted: stat.quizzesCompleted + (params.kind === 'quiz' ? 1 : 0),
      gamesWon: stat.gamesWon + (params.kind === 'game' ? 1 : 0),
      starsEarned: stat.starsEarned + bonusStars,
    },
    {
      type: params.kind,
      labelAr: params.labelAr,
      detailAr: params.detailAr,
      isSuccess: true,
    }
  );

  return {
    ...state,
    points: state.points + bonusPoints,
    stars: state.stars + bonusStars,
    completedTopicIds,
    dailyStats: { ...state.dailyStats, [today]: updatedStat },
  };
}

export function tickTimeSpent(state: ProgressState, seconds = 5): ProgressState {
  const { today, stat } = ensureToday(state);
  return {
    ...state,
    dailyStats: {
      ...state.dailyStats,
      [today]: {
        ...stat,
        secondsSpent: stat.secondsSpent + seconds,
      },
    },
  };
}

export function setSelectedLevel(state: ProgressState, level: LevelNumber): ProgressState {
  return { ...state, selectedLevel: level };
}

export function recordStageCompleted(
  state: ProgressState,
  params: {
    stageId: string;
    islandId: string;
    starsEarned: number; // 1 to 3
    labelAr: string;
    detailAr: string;
    learnedWordIdsInStage?: string[];
  }
): ProgressState {
  const { today, stat } = ensureToday(state);
  const prevStars = state.stageStars[params.stageId] || 0;
  const bestStars = Math.max(prevStars, Math.min(3, Math.max(1, params.starsEarned)));
  const newStarsDelta = Math.max(0, bestStars - prevStars);

  const completedStageIds = state.completedStageIds.includes(params.stageId)
    ? state.completedStageIds
    : [...state.completedStageIds, params.stageId];

  const addedWords = (params.learnedWordIdsInStage || []).filter(
    (id) => !state.learnedWordIds.includes(id)
  );
  const learnedWordIds = [...state.learnedWordIds, ...addedWords];
  const wordsToday = Array.from(new Set([...stat.wordsLearned, ...(params.learnedWordIdsInStage || [])]));

  const bonusPoints = 25 + bestStars * 10;

  const updatedStat = pushActivity(
    {
      ...stat,
      wordsLearned: wordsToday,
      gamesWon: stat.gamesWon + 1,
      starsEarned: stat.starsEarned + newStarsDelta,
    },
    {
      type: 'game',
      labelAr: params.labelAr,
      detailAr: params.detailAr,
      isSuccess: true,
    }
  );

  return {
    ...state,
    points: state.points + bonusPoints,
    stars: state.stars + newStarsDelta,
    learnedWordIds,
    completedStageIds,
    stageStars: {
      ...state.stageStars,
      [params.stageId]: bestStars,
    },
    dailyStats: { ...state.dailyStats, [today]: updatedStat },
  };
}

export function formatDurationAr(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} ثانية`;
  if (secs === 0) return `${mins} دقيقة`;
  return `${mins} د و ${secs} ث`;
}
