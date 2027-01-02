// frontend/src/types/flashcard.ts

export type CardState = "new" | "learning" | "review" | "lapsed";

export enum ReviewRating {
  AGAIN = 1,
  HARD = 2,
  PASS = 3,
  GOOD = 4,
  EASY = 5,
}

export interface CardReviewLog {
  reviewed_at: string;
  quality: number;
  scheduled_days: number;
  actual_days: number;
  ease_factor: number;
  state_before: CardState;
  state_after: CardState;
}

export interface FlashcardItem {
  id?: string;
  card_id: string;
  deck_id: string;
  user_id?: string;
  front: string;
  back: string;
  hints?: string[];
  hint?: string;
  ease_factor?: number;
  interval_days?: number;
  repetitions?: number;
  next_review?: string;
  due_date?: string;
  last_review?: string | null;
  created_at?: string;
  tags?: string[];
  state?: CardState;
  is_active?: boolean;
}

export type Flashcard = FlashcardItem;

export interface FlashcardDeck {
  id?: string;
  deck_id: string;
  user_id?: string;
  title: string;
  description?: string;
  subject?: string;
  tags?: string[];
  document_ids?: string[];
  target_mastery?: number;
  card_count?: number;
  due_count?: number;
  mastery_percentage?: number;
  total_cards?: number;
  new_cards?: number;
  learning_cards?: number;
  review_cards?: number;
  lapsed_cards?: number;
  retention_rate?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type DeckInDB = FlashcardDeck;

export interface CreateDeckPayload {
  title: string;
  description?: string;
  subject?: string;
  tags?: string[];
  document_ids?: string[];
  target_mastery?: number;
}

export type CreateDeckRequest = CreateDeckPayload;

export interface UpdateDeckPayload {
  title?: string;
  description?: string;
  subject?: string;
  tags?: string[];
  target_mastery?: number;
}

export type UpdateDeckRequest = UpdateDeckPayload;

export interface CreateCardPayload {
  front: string;
  back: string;
  hints?: string[];
  hint?: string;
  tags?: string[];
  document_id?: string;
  chunk_id?: string;
}

export interface UpdateCardPayload {
  front?: string;
  back?: string;
  hints?: string[];
  hint?: string;
  tags?: string[];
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
  queue: FlashcardItem[];
}

export type StudySession = StudySessionResponse;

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

export interface ReviewRatingPayload {
  card_id: string;
  quality: 1 | 2 | 4 | 5;
}

export interface AIGenerationRequest {
  document_id?: string;
  chunk_ids?: string[];
  count: number;
  focus?: string;
  max_cards?: number;
  focus_instructions?: string;
}

export interface AIGenerationResponse {
  deck_id: string;
  generated_count?: number;
  cards_created?: number;
  cards: FlashcardItem[];
  message?: string;
}

export type ExportFormat = "anki" | "csv" | "json";
