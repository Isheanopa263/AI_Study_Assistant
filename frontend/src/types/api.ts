/**
 * src/types/api.ts
 * ============================================================================
 * Complete TypeScript Data Contracts for AI Study Assistant.
 * Strictly mirrors FastAPI Pydantic schemas across all backend services.
 * ============================================================================
 */

// ============================================================================
// 1. Authentication & User Models (Phase 1 & 2)
// ============================================================================
export type UserRole = "student" | "admin";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  role?: UserRole;
}

// ============================================================================
// 2. Health & System Resilience Models (Phase 2)
// ============================================================================
export interface HealthResponse {
  status: string;
  environment: string;
  version: string;
  database: string;
}

export interface CircuitBreakerStatus {
  state: "CLOSED" | "OPEN" | "HALF_OPEN";
  failure_count: number;
  failure_threshold: number;
  recovery_timeout: number;
  last_state_change: string;
}

export interface ResilienceStatus {
  circuit_breaker: CircuitBreakerStatus;
  rate_limiting: {
    enabled: boolean;
    limit: string;
  };
}

// ============================================================================
// 3. AI Persona & Tutor Models (Phase 4 / Phase 8)
// Strictly mirrors backend PersonaType and PersonaDefinition
// ============================================================================
export type PersonaLevel =
  | "socratic"
  | "exam_cram"
  | "feynman"
  | "strict_examiner"
  | "study_buddy";

export interface Persona {
  id: PersonaLevel;
  name: string;
  description: string;
  tone: string;
  best_for: string;
  example_interaction: string;
  tagline?: string;
  system_prompt_snippet?: string;
  pedagogical_focus?: string;
  icon?: string;
}

export interface PersonaListResponse {
  personas: Persona[];
  active_persona_id: PersonaLevel;
}

// ============================================================================
// 4. Adaptive Learning & Mastery Models (Phase 8)
// ============================================================================
export type MasteryLevel = "novice" | "intermediate" | "advanced" | "master";

export interface TopicMastery {
  topic: string;
  score: number; // 0.0 to 1.0
  level: MasteryLevel;
  interactions_count: number;
  last_assessed: string;
}

export interface AdaptiveProfileResponse {
  user_id: string;
  overall_mastery: number; // 0.0 to 1.0
  learning_style: "visual" | "conceptual" | "practical" | "step_by_step";
  topics: Record<string, TopicMastery>;
  recommended_difficulty: "easy" | "medium" | "hard";
  recent_strengths: string[];
  recent_weaknesses: string[];
}

export interface UpdateAdaptiveProfileRequest {
  learning_style?: "visual" | "conceptual" | "practical" | "step_by_step";
  topic_update?: {
    topic: string;
    score_delta: number;
  };
}

export interface AdaptiveRecommendation {
  topic: string;
  suggested_action: string;
  recommended_persona: PersonaLevel;
  rationale: string;
}

// ============================================================================
// 5. Document Ingestion & Vault Models (Phase 1 & 2)
// ============================================================================
export type DocumentStatus = "pending" | "processing" | "indexed" | "failed";

export interface DocumentChunk {
  chunk_index: number;
  text_content: string;
  token_count: number;
  has_embedding: boolean;
}

export interface DocumentItem {
  id: string;
  document_id?: string;
  user_id: string;
  filename: string;
  title?: string;
  file_type: "pdf" | "docx" | "txt" | "md";
  file_size_bytes: number;
  file_size?: number;
  status: DocumentStatus;
  total_chunks: number;
  chunk_count?: number;
  error_message?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface DocumentListResponse {
  documents: DocumentItem[];
  total_count: number;
  total?: number;
  page?: number;
  limit?: number;
}

export interface DocumentDetailResponse {
  document: DocumentItem;
  chunks: DocumentChunk[];
}

export interface DocumentUploadResponse {
  document_id: string;
  id?: string;
  filename: string;
  title?: string;
  status: DocumentStatus;
  message: string;
}

// ============================================================================
// 6. RAG, Citations & Vector Search Models (Phase 2 & 3)
// ============================================================================
export interface RAGCitation {
  document_id: string;
  filename: string;
  chunk_index: number;
  snippet: string;
  similarity_score: number;
}

export interface RAGQueryRequest {
  query: string;
  top_k?: number;
  document_ids?: string[];
}

export interface RAGQueryResponse {
  query: string;
  results: RAGCitation[];
  total_found: number;
}

// ============================================================================
// 7. Chat Sessions & Conversational Assistant (Phase 4)
// ============================================================================
export type MessageRole = "user" | "assistant" | "system";

export interface ChatMessage {
  id: string;
  message_id?: string;
  session_id: string;
  user_id?: string;
  role: MessageRole;
  content: string;
  tokens_used?: number;
  persona_id?: PersonaLevel | string;
  citations?: RAGCitation[];
  created_at: string;
}

export interface ChatSession {
  id: string;
  session_id: string;
  user_id: string;
  title: string;
  summary?: string | null;
  persona_id: PersonaLevel | string;
  created_at: string;
  updated_at: string;
  message_count?: number;
  last_message_preview?: string;
}

export interface SessionListResponse {
  sessions: ChatSession[];
  total_count: number;
}

export interface CreateSessionRequest {
  title?: string;
  persona_id?: PersonaLevel | string;
}

export interface SendMessageRequest {
  content: string;
  persona_id?: PersonaLevel | string;
  document_ids?: string[];
  include_rag?: boolean;
}

export interface SendMessageResponse {
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  citations: RAGCitation[];
  detected_topics?: string[];
}

// ============================================================================
// 8. Centralized API Error Response Contract
// ============================================================================
export interface ApiErrorDetail {
  loc?: (string | number)[];
  msg: string;
  type?: string;
}

export interface ApiErrorResponse {
  detail: string | ApiErrorDetail[];
  status_code?: number;
  error_code?: string;
}
