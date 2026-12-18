export type ReviewRating = "again" | "hard" | "good" | "easy";

export type CardStatus = "new" | "learning" | "mastered";

export interface Deck {
  id: string;
  name: string;
  code: string;
  description: string;
  createdAt: string;
}

export interface Card {
  id: string;
  deckId: string;
  topic: string;
  prompt: string;
  referenceAnswer: string;
  keywords: string[];
  sourceName?: string;
  sourceExcerpt?: string;
  // SM-2 Spaced-Repetition-Felder
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: string;
  lastReviewedAt: string | null;
}

export interface ExtractedCardDraft {
  id: string;
  selected: boolean;
  topic: string;
  prompt: string;
  referenceAnswer: string;
  keywords: string[];
  sourceExcerpt: string;
}

export interface EvaluationResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  hasExample: boolean;
  hasReasoning: boolean;
  wordCount: number;
  suggestedRating: ReviewRating;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviews: number;
}