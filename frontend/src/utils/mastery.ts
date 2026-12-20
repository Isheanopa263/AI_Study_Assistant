/**
 * src/utils/mastery.ts
 * ============================================================================
 * Client-Side Adaptive Mastery Estimation Heuristic.
 * Deterministic, side-effect-free comprehension scoring derived from
 * observable session telemetry (engagement + RAG grounding).
 *
 * INTERIM IMPLEMENTATION: This heuristic bridges the gap until the backend
 * adaptive mastery engine (Phase 6 educational agents) exposes authoritative
 * telemetry. Swap the call site in ChatPage when that lands.
 * ============================================================================
 */

import { ChatMessage } from "../types/api";

/**
 * Scoring weights:
 * - Engagement (max 60 pts): each user turn adds 8 pts (active recall effort).
 * - Grounding  (max 40 pts): each RAG-cited assistant turn adds 10 pts
 *   (answers verified against the student's own indexed study materials).
 */
const MAX_ENGAGEMENT_POINTS = 60;
const MAX_GROUNDING_POINTS = 40;
const POINTS_PER_USER_TURN = 8;
const POINTS_PER_GROUNDED_TURN = 10;

/**
 * Computes an estimated mastery score (0-100) for a conversation.
 *
 * @param messages - The full ChatMessage array of the active session.
 * @returns A clamped integer score between 0 and 100.
 */
export const computeMasteryEstimate = (messages: ChatMessage[]): number => {
  const userTurns = messages.filter((m) => m.role === "user").length;

  const groundedTurns = messages.filter(
    (m) => m.role === "assistant" && (m.citations?.length ?? 0) > 0,
  ).length;

  const engagement = Math.min(
    MAX_ENGAGEMENT_POINTS,
    userTurns * POINTS_PER_USER_TURN,
  );
  const grounding = Math.min(
    MAX_GROUNDING_POINTS,
    groundedTurns * POINTS_PER_GROUNDED_TURN,
  );

  return Math.min(100, engagement + grounding);
};
