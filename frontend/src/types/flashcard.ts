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
