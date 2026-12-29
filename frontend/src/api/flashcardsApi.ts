/**
 * Dedicated API client for Flashcard Decks, Flashcard Items, and SM-2 Study Sessions.
 * Connects directly to FastAPI endpoints mounted at /api/flashcards.
 */

import axios from "axios";
import {
  CreateDeckRequest,
  DeckDetailResponse,
  FlashcardDeck,
  FlashcardItem,
  ReviewRating,
  SM2ReviewResponse,
  StudyQueueResponse,
  StudySessionResponse,
  SessionReviewResponse,
  SessionCompleteResponse,
  AIGenerateCardsRequest,
  AIGenerateCardsResponse,
} from "../types/flashcard";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const client = axios.create({
  baseURL: `${API_BASE_URL}/api/flashcards`,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach bearer token dynamically from localStorage if present
client.interceptors.request.use((config) => {
  const token =
    localStorage.getItem("auth_token") || localStorage.getItem("study_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const flashcardsApi = {
  // ==========================================
  // Deck Operations
  // ==========================================
  listDecks: async (subject?: string): Promise<FlashcardDeck[]> => {
    const res = await client.get<FlashcardDeck[]>("/decks", {
      params: subject ? { subject } : undefined,
    });
    return res.data;
  },

  getDeck: async (deckId: string): Promise<DeckDetailResponse> => {
    const res = await client.get<DeckDetailResponse>(`/decks/${deckId}`);
    return res.data;
  },

  createDeck: async (data: CreateDeckRequest): Promise<FlashcardDeck> => {
    const res = await client.post<FlashcardDeck>("/decks", data);
    return res.data;
  },

  updateDeck: async (
    deckId: string,
    data: Partial<CreateDeckRequest>,
  ): Promise<FlashcardDeck> => {
    const res = await client.put<FlashcardDeck>(`/decks/${deckId}`, data);
    return res.data;
  },

  deleteDeck: async (deckId: string): Promise<void> => {
    await client.delete(`/decks/${deckId}`);
  },

  // ==========================================
  // Flashcard Item Operations
  // ==========================================
  createCard: async (
    deckId: string,
    front: string,
    back: string,
    hints?: string[],
  ): Promise<FlashcardItem> => {
    const res = await client.post<FlashcardItem>(`/decks/${deckId}/cards`, {
      deck_id: deckId,
      front,
      back,
      hints: hints || [],
    });
    return res.data;
  },

  listCardsInDeck: async (deckId: string): Promise<FlashcardItem[]> => {
    const res = await client.get<FlashcardItem[]>(`/decks/${deckId}/cards`);
    return res.data;
  },

  getDueCards: async (deckId: string): Promise<FlashcardItem[]> => {
    const res = await client.get<FlashcardItem[]>(`/decks/${deckId}/due`);
    return res.data;
  },

  deleteCard: async (cardId: string): Promise<void> => {
    await client.delete(`/cards/${cardId}`);
  },

  reviewCardDirect: async (
    cardId: string,
    rating: ReviewRating,
  ): Promise<SM2ReviewResponse> => {
    const res = await client.post<SM2ReviewResponse>(
      `/cards/${cardId}/review`,
      { rating },
    );
    return res.data;
  },

  // ==========================================
  // Study Queue & Session Operations
  // ==========================================
  getStudyQueue: async (deckId: string): Promise<StudyQueueResponse> => {
    const res = await client.get<StudyQueueResponse>(`/decks/${deckId}/queue`);
    return res.data;
  },

  startStudySession: async (deckId: string): Promise<StudySessionResponse> => {
    const res = await client.post<StudySessionResponse>(
      `/decks/${deckId}/session/start`,
    );
    return res.data;
  },

  submitSessionReview: async (
    sessionId: string,
    cardId: string,
    rating: ReviewRating,
    timeSpentSeconds: number = 0,
  ): Promise<SessionReviewResponse> => {
    const res = await client.post<SessionReviewResponse>(
      `/sessions/${sessionId}/review`,
      {
        card_id: cardId,
        rating,
        time_spent_seconds: timeSpentSeconds,
      },
    );
    return res.data;
  },

  completeStudySession: async (
    sessionId: string,
  ): Promise<SessionCompleteResponse> => {
    const res = await client.post<SessionCompleteResponse>(
      `/sessions/${sessionId}/complete`,
    );
    return res.data;
  },

  // ==========================================
  // AI Flashcard Distillation
  // ==========================================
  generateCardsFromDocument: async (
    data: AIGenerateCardsRequest,
  ): Promise<AIGenerateCardsResponse> => {
    const res = await client.post<AIGenerateCardsResponse>("/generate", data);
    return res.data;
  },
};
