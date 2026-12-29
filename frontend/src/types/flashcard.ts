/**
 * src/types/flashcard.ts
 * ============================================================================
 * Domain-driven TypeScript contracts for SuperMemo-2 Flashcard Engine.
 * Reconciled against backend/app/schemas/flashcard.py.
 * ============================================================================
 */

export type ReviewRating = 1 | 2 | 3 | 4 | 5;

export interface FlashcardItem {
  id: string;
  card_id?: string;
  deck_id: string;
  user_id: string;
  front: string;
  back: string;
  hints?: string[];
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review: string;
  last_review?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface FlashcardDeck {
  id: string;
  deck_id?: string;
  user_id: string;
  title: string;
  description?: string | null;
  subject?: string | null;
  document_ids?: string[];
  card_count: number;
  due_count: number;
  mastery_percentage?: number;
  created_at: string;
  updated_at?: string;
}

export interface CreateDeckRequest {
  title: string;
  description?: string;
  subject?: string;
  document_ids?: string[];
}

export interface CreateFlashcardRequest {
  front: string;
  back: string;
  hints?: string[];
}

export interface SM2ReviewPayload {
  rating: ReviewRating; // 1: Again, 2: Hard, 4: Good, 5: Easy
  time_spent_seconds?: number;
}

export interface SM2ReviewResponse {
  card_id: string;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review: string;
  message: string;
}

export interface DeckDetailResponse {
  deck: FlashcardDeck;
  cards: FlashcardItem[];
  due_cards: FlashcardItem[];
}

export interface StudyQueueResponse {
  deck_id: string;
  total_due: number;
  overdue_count: number;
  new_count: number;
  queue: FlashcardItem[];
}

export interface StudySessionResponse {
  session_id: string;
  deck_id: string;
  user_id: string;
  total_cards: number;
  cards_remaining: number;
  cards_reviewed: number;
  correct_count: number;
  lapse_count: number;
  is_completed: boolean;
  started_at: string;
  completed_at?: string | null;
  queue?: FlashcardItem[];
}

export interface SessionReviewResponse {
  session_id: string;
  card_id: string;
  rating: ReviewRating;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review: string;
  requeued_in_session: boolean;
  cards_remaining: number;
  message: string;
}

export interface SessionCompleteResponse {
  session_id: string;
  deck_id: string;
  total_cards: number;
  cards_reviewed: number;
  correct_count: number;
  lapse_count: number;
  accuracy_percentage: number;
  duration_seconds: number;
  completed_at: string;
  message: string;
}

export interface AIGenerateCardsRequest {
  deck_id: string;
  document_id: string;
  max_cards?: number;
  focus_topic?: string;
}

export interface AIGenerateCardsResponse {
  deck_id: string;
  generated_count: number;
  cards: FlashcardItem[];
  message: string;
}
