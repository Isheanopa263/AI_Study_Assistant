// frontend/src/api/flashcardsApi.ts

import { apiClient } from "./client";
import {
  FlashcardDeck,
  CreateDeckPayload,
  UpdateDeckPayload,
  FlashcardItem,
  CreateCardPayload,
  UpdateCardPayload,
  StudyQueueResponse,
  StudySessionResponse,
  SessionReviewResponse,
  SessionCompleteResponse,
  ReviewRating,
  AIGenerationRequest,
  AIGenerationResponse,
} from "../types/flashcard";

export const flashcardsApi = {
  // Deck Operations
  async listDecks(): Promise<FlashcardDeck[]> {
    const response = await apiClient.get<FlashcardDeck[]>("/flashcards/decks");
    return response.data;
  },

  async getDeck(deckId: string): Promise<FlashcardDeck> {
    const response = await apiClient.get<FlashcardDeck>(
      `/flashcards/decks/${deckId}`,
    );
    return response.data;
  },

  async createDeck(payload: CreateDeckPayload): Promise<FlashcardDeck> {
    const response = await apiClient.post<FlashcardDeck>(
      "/flashcards/decks",
      payload,
    );
    return response.data;
  },

  async updateDeck(
    deckId: string,
    payload: UpdateDeckPayload,
  ): Promise<FlashcardDeck> {
    const response = await apiClient.put<FlashcardDeck>(
      `/flashcards/decks/${deckId}`,
      payload,
    );
    return response.data;
  },

  async deleteDeck(deckId: string): Promise<void> {
    await apiClient.delete(`/flashcards/decks/${deckId}`);
  },

  // Card Operations
  async listCards(deckId: string): Promise<FlashcardItem[]> {
    const response = await apiClient.get<FlashcardItem[]>(
      `/flashcards/decks/${deckId}/cards`,
    );
    return response.data;
  },

  async createCard(
    deckId: string,
    payload: CreateCardPayload,
  ): Promise<FlashcardItem> {
    const response = await apiClient.post<FlashcardItem>(
      `/flashcards/decks/${deckId}/cards`,
      payload,
    );
    return response.data;
  },

  async updateCard(
    cardId: string,
    payload: UpdateCardPayload,
  ): Promise<FlashcardItem> {
    const response = await apiClient.put<FlashcardItem>(
      `/flashcards/cards/${cardId}`,
      payload,
    );
    return response.data;
  },

  async deleteCard(cardId: string): Promise<void> {
    await apiClient.delete(`/flashcards/cards/${cardId}`);
  },

  // Study Queue & Session Management
  async getStudyQueue(
    deckId: string,
    maxNew = 20,
    maxReview = 50,
  ): Promise<StudyQueueResponse> {
    const response = await apiClient.get<StudyQueueResponse>(
      `/flashcards/decks/${deckId}/queue?max_new=${maxNew}&max_review=${maxReview}`,
    );
    return response.data;
  },

  async startStudySession(
    deckId: string,
    maxNew = 20,
    maxReview = 50,
  ): Promise<StudySessionResponse> {
    const response = await apiClient.post<StudySessionResponse>(
      `/flashcards/decks/${deckId}/session/start`,
      { max_new_cards: maxNew, max_review_cards: maxReview },
    );
    return response.data;
  },

  async submitSessionReview(
    sessionId: string,
    cardId: string,
    rating: ReviewRating | number,
    timeSpentSeconds = 0,
  ): Promise<SessionReviewResponse> {
    const response = await apiClient.post<SessionReviewResponse>(
      `/flashcards/sessions/${sessionId}/review`,
      {
        card_id: cardId,
        rating: Number(rating),
        time_spent_seconds: timeSpentSeconds,
      },
    );
    return response.data;
  },

  async completeStudySession(
    sessionId: string,
  ): Promise<SessionCompleteResponse> {
    const response = await apiClient.post<SessionCompleteResponse>(
      `/flashcards/sessions/${sessionId}/complete`,
    );
    return response.data;
  },

  async reviewCardDirect(
    cardId: string,
    rating: ReviewRating | number,
    timeSpentSeconds = 0,
  ): Promise<any> {
    const response = await apiClient.post(
      `/flashcards/cards/${cardId}/review`,
      {
        rating: Number(rating),
        time_spent_seconds: timeSpentSeconds,
      },
    );
    return response.data;
  },

  // AI Flashcard Generation
  async generateWithAI(
    deckId: string,
    payload: AIGenerationRequest,
  ): Promise<AIGenerationResponse> {
    const response = await apiClient.post<AIGenerationResponse>(
      `/flashcards/decks/${deckId}/generate-ai`,
      payload,
    );
    return response.data;
  },
};

// Ergonomic top-level exports
export const getDecks = flashcardsApi.listDecks;
export const getDeckById = flashcardsApi.getDeck;
export const createDeck = flashcardsApi.createDeck;
export const updateDeck = flashcardsApi.updateDeck;
export const deleteDeck = flashcardsApi.deleteDeck;
export const getCardsInDeck = flashcardsApi.listCards;
export const createCardInDeck = flashcardsApi.createCard;
export const updateCard = flashcardsApi.updateCard;
export const deleteCard = flashcardsApi.deleteCard;
export const getStudyQueue = flashcardsApi.getStudyQueue;
export const startStudySession = flashcardsApi.startStudySession;
export const submitSessionReview = flashcardsApi.submitSessionReview;
export const completeStudySession = flashcardsApi.completeStudySession;
export const reviewCardDirect = flashcardsApi.reviewCardDirect;
export const generateAIFlashcards = flashcardsApi.generateWithAI;
