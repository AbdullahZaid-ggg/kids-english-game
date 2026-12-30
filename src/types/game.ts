export type LevelNumber = 1 | 2 | 3;

export type GameMechanic =
  | 'audio-pop'       // استمع للكلمة واختر البطاقة الصحيحة
  | 'match-pairs'     // مطابقة الأزواج (إنجليزي - عربي)
  | 'missing-letter'  // لغز الحرف الناقص
  | 'spell-tiles'     // بركان الحروف (ترتيب الحروف بالصوت)
  | 'speed-meaning'   // سباق المعاني
  | 'sentence-bridge' // جسر الجمل (إكمال الجملة)
  | 'sentence-build'; // ترتيب الجملة السحرية

export interface WordItem {
  id: string;
  word: string;
  arabic: string;
  phonetic: string;
  emoji: string;
  exampleEn: string;
  exampleAr: string;
}

export interface SentenceItem {
  id: string;
  en: string;
  ar: string;
  focusWord: string;
  emoji: string;
}

export interface StageDef {
  id: string;
  titleAr: string;
  subtitleAr: string;
  mechanic: GameMechanic;
  icon: string;
  isBoss?: boolean;
  wordSlice: [number, number]; // e.g., [0, 10] or [10, 20] or [0, 20]
}

export interface Island {
  id: string;
  order: number;
  titleAr: string;
  titleEn: string;
  emoji: string;
  themeColor: string;
  gradient: string;
  descriptionAr: string;
  words: WordItem[];
  sentences: SentenceItem[];
  stages: StageDef[];
}

export interface WrongWordEntry {
  wordId: string;
  word: string;
  arabic: string;
  phonetic: string;
  emoji: string;
  exampleEn: string;
  exampleAr: string;
  topicId: string;
  wrongCount: number;
  lastWrongAt: string;
}

export interface ActivityEntry {
  id: string;
  time: string;
  type: 'flashcard' | 'sentence' | 'quiz' | 'game' | 'review' | 'ai';
  labelAr: string;
  detailAr: string;
  isSuccess?: boolean;
}

export interface DailyStat {
  date: string;
  secondsSpent: number;
  wordsLearned: string[];
  sentencesPracticed: string[];
  correctCount: number;
  wrongCount: number;
  quizzesCompleted: number;
  gamesWon: number;
  starsEarned: number;
  activities: ActivityEntry[];
}

export interface ProgressState {
  childName: string;
  points: number;
  stars: number;
  selectedLevel: LevelNumber;
  learnedWordIds: string[];
  learnedSentenceIds: string[];
  completedTopicIds: string[];
  completedStageIds: string[];
  stageStars: Record<string, number>;
  freeExploreMode: boolean;
  wrongWords: WrongWordEntry[];
  dailyStats: Record<string, DailyStat>;
  lastActiveDate: string;
  streakDays: number;
}

export interface AIStatus {
  aiEnabled: boolean;
  provider: 'gemini' | 'nvidia';
  availableProviders?: {
    gemini: boolean;
    nvidia: boolean;
  };
  message: string;
}

export interface AIGeneratedQuiz {
  questionAr: string;
  promptEn: string;
  options: string[];
  correctIndex: number;
  hintAr: string;
}

export interface AIGeneratedLesson {
  titleAr: string;
  words: Array<{
    word: string;
    arabic: string;
    phonetic: string;
    emoji: string;
    exampleEn: string;
    exampleAr: string;
  }>;
  sentences: Array<{
    en: string;
    ar: string;
  }>;
  quiz: AIGeneratedQuiz[];
}

export interface AIExplanation {
  encouragement: string;
  explanationAr: string;
  tipEn: string;
  tipAr: string;
}

export interface AISuggestion {
  greeting: string;
  recommendationTitle: string;
  reasonAr: string;
  suggestedAction: 'review' | 'flashcards' | 'sentences' | 'quiz';
  encouragement: string;
}
