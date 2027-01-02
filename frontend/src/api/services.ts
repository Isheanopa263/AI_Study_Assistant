/**
 * src/api/services.ts
 * ============================================================================
 * Domain-Driven API Service Layer.
 * Exposes strictly typed async functions for all backend capabilities and
 * adapts FastAPI Pydantic responses to normalized frontend interfaces.
 * ============================================================================
 */

import { apiClient } from "./client";
import {
  User,
  TokenResponse,
  LoginRequest,
  RegisterRequest,
  HealthResponse,
  ResilienceStatus,
  PersonaListResponse,
  Persona,
  AdaptiveProfileResponse,
  UpdateAdaptiveProfileRequest,
  AdaptiveRecommendation,
  DocumentItem,
  DocumentListResponse,
  DocumentDetailResponse,
  DocumentUploadResponse,
  DocumentStatus,
  RAGQueryRequest,
  RAGQueryResponse,
  SessionListResponse,
  ChatSession,
  CreateSessionRequest,
  SendMessageRequest,
  SendMessageResponse,
  ChatMessage,
} from "../types/api";

// ============================================================================
// Internal Normalizers (Backend Pydantic <-> Frontend State)
// ============================================================================

interface RawBackendSession {
  session_id?: string;
  id?: string;
  user_id: string;
  title?: string | null;
  summary?: string | null;
  persona_id?: string;
  message_count?: number;
  created_at: string;
  updated_at?: string;
}

function normalizeSession(raw: RawBackendSession): ChatSession {
  const resolvedId = raw.session_id || raw.id || "";
  return {
    id: resolvedId,
    session_id: resolvedId,
    user_id: raw.user_id,
    title: raw.title || "New Study Session",
    summary: raw.summary ?? null,
    persona_id: raw.persona_id || "study_buddy",
    message_count: raw.message_count ?? 0,
    created_at: raw.created_at,
    updated_at: raw.updated_at || raw.created_at,
  };
}

interface RawBackendMessage {
  message_id?: string;
  id?: string;
  session_id: string;
  user_id?: string;
  role: "user" | "assistant" | "system";
  content: string;
  tokens_used?: number;
  persona_id?: string;
  citations?: ChatMessage["citations"];
  created_at: string;
}

function normalizeMessage(raw: RawBackendMessage): ChatMessage {
  const resolvedId = raw.message_id || raw.id || `msg-${Date.now()}`;
  return {
    id: resolvedId,
    message_id: resolvedId,
    session_id: raw.session_id,
    user_id: raw.user_id,
    role: raw.role,
    content: raw.content,
    tokens_used: raw.tokens_used ?? 0,
    persona_id: raw.persona_id,
    citations: raw.citations || [],
    created_at: raw.created_at || new Date().toISOString(),
  };
}

interface RawBackendDocument {
  id?: string;
  document_id?: string;
  user_id: string;
  filename?: string;
  title?: string;
  file_type: "pdf" | "docx" | "txt" | "md";
  file_size_bytes?: number;
  file_size?: number;
  status?: DocumentStatus;
  total_chunks?: number;
  chunk_count?: number;
  error_message?: string | null;
  created_at?: string;
  updated_at?: string;
}

function normalizeDocument(raw: RawBackendDocument): DocumentItem {
  const resolvedId = raw.id || raw.document_id || "";
  const resolvedName = raw.filename || raw.title || "Untitled Document";
  const resolvedSize = raw.file_size_bytes ?? raw.file_size ?? 0;
  const resolvedChunks = raw.total_chunks ?? raw.chunk_count ?? 0;

  return {
    id: resolvedId,
    document_id: resolvedId,
    user_id: raw.user_id,
    filename: resolvedName,
    title: resolvedName,
    file_type: raw.file_type,
    file_size_bytes: resolvedSize,
    file_size: resolvedSize,
    status: raw.status || "indexed",
    total_chunks: resolvedChunks,
    chunk_count: resolvedChunks,
    error_message: raw.error_message ?? null,
    created_at: raw.created_at || new Date().toISOString(),
    updated_at: raw.updated_at || raw.created_at,
  };
}

// ============================================================================
// 1. Authentication Service
// ============================================================================
export const authApi = {
  async login(credentials: LoginRequest): Promise<TokenResponse> {
    const response = await apiClient.post<TokenResponse>(
      "/auth/login",
      credentials,
    );
    return response.data;
  },

  async register(data: RegisterRequest): Promise<User> {
    const response = await apiClient.post<User>("/auth/register", data);
    return response.data;
  },

  async getMe(): Promise<User> {
    const response = await apiClient.get<User>("/auth/me");
    return response.data;
  },
};

// ============================================================================
// 2. Health & Resilience Service
// ============================================================================
export const healthApi = {
  async getHealth(): Promise<HealthResponse> {
    const response = await apiClient.get<HealthResponse>("/health");
    return response.data;
  },

  async getResilienceStatus(): Promise<ResilienceStatus> {
    const response = await apiClient.get<ResilienceStatus>(
      "/chat/resilience/status",
    );
    return response.data;
  },
};

// ============================================================================
// 3. AI Personas Service
// ============================================================================
export const personasApi = {
  async list(): Promise<PersonaListResponse> {
    const response = await apiClient.get<PersonaListResponse>("/personas");
    return response.data;
  },

  async getById(personaId: string): Promise<Persona> {
    const response = await apiClient.get<Persona>(`/personas/${personaId}`);
    return response.data;
  },
};

// ============================================================================
// 4. Adaptive Learning Service
// ============================================================================
export const adaptiveApi = {
  async getProfile(): Promise<AdaptiveProfileResponse> {
    const response =
      await apiClient.get<AdaptiveProfileResponse>("/adaptive/profile");
    return response.data;
  },

  async updateProfile(
    data: UpdateAdaptiveProfileRequest,
  ): Promise<AdaptiveProfileResponse> {
    const response = await apiClient.post<AdaptiveProfileResponse>(
      "/adaptive/profile",
      data,
    );
    return response.data;
  },

  async getRecommendations(): Promise<AdaptiveRecommendation[]> {
    const response = await apiClient.get<AdaptiveRecommendation[]>(
      "/adaptive/recommendations",
    );
    return response.data;
  },
};

// ============================================================================
// 5. Document Study Vault & Ingestion Service
// ============================================================================
export const documentsApi = {
  async upload(file: File): Promise<DocumentUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await apiClient.post<RawBackendDocument>(
      "/documents/upload-and-index",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    const doc = normalizeDocument(response.data);
    return {
      document_id: doc.id,
      id: doc.id,
      filename: doc.filename,
      title: doc.title,
      status: doc.status,
      message: "Document uploaded and indexed successfully.",
    };
  },

  async list(
    skip: number = 0,
    limit: number = 50,
  ): Promise<DocumentListResponse> {
    const page = Math.floor(skip / limit) + 1;
    const response = await apiClient.get<{
      documents: RawBackendDocument[];
      total?: number;
      total_count?: number;
      page?: number;
      limit?: number;
    }>("/documents/", {
      params: { page, limit },
    });

    const docs = (response.data.documents || []).map(normalizeDocument);
    const totalCount =
      response.data.total ?? response.data.total_count ?? docs.length;

    return {
      documents: docs,
      total_count: totalCount,
      total: totalCount,
      page: response.data.page ?? page,
      limit: response.data.limit ?? limit,
    };
  },

  async getById(documentId: string): Promise<DocumentDetailResponse> {
    const [docRes, chunksRes] = await Promise.all([
      apiClient.get<RawBackendDocument>(`/documents/${documentId}`),
      apiClient
        .get<{
          document_id: string;
          total_chunks: number;
          chunks: Array<{
            id?: string;
            chunk_id?: string;
            document_id?: string;
            text?: string;
            text_content?: string;
            chunk_index?: number;
            estimated_tokens?: number;
            token_count?: number;
          }>;
        }>(`/documents/${documentId}/chunks`)
        .catch(() => ({
          data: { document_id: documentId, total_chunks: 0, chunks: [] },
        })),
    ]);

    const doc = normalizeDocument(docRes.data);
    const rawChunks = chunksRes.data?.chunks || [];
    const normalizedChunks = rawChunks.map((c, idx) => ({
      chunk_id: c.chunk_id || c.id || `chunk-${idx}`,
      document_id: documentId,
      chunk_index: c.chunk_index ?? idx,
      text_content: c.text_content || c.text || "",
      token_count: c.token_count ?? c.estimated_tokens ?? 0,
      has_embedding: true,
    }));

    return {
      document: doc,
      chunks: normalizedChunks,
    };
  },

  async delete(
    documentId: string,
  ): Promise<{ message: string; document_id: string }> {
    await apiClient.delete(`/documents/${documentId}`);
    return {
      message: "Document deleted",
      document_id: documentId,
    };
  },

  async reindex(
    documentId: string,
  ): Promise<{ message: string; document_id: string }> {
    await apiClient.post(`/documents/${documentId}/index`, {});
    return {
      message: "Document re-indexed",
      document_id: documentId,
    };
  },
};

// ============================================================================
// 6. RAG & Vector Search Service
// ============================================================================
export const ragApi = {
  async query(request: RAGQueryRequest): Promise<RAGQueryResponse> {
    const response = await apiClient.post<RAGQueryResponse>(
      "/rag/query",
      request,
    );
    return response.data;
  },
};

// ============================================================================
// 7. Conversational Chat & Session Service
// ============================================================================
export const chatApi = {
  async listSessions(
    skip: number = 0,
    limit: number = 20,
  ): Promise<SessionListResponse> {
    const page = Math.floor(skip / limit) + 1;
    const response = await apiClient.get<
      | RawBackendSession[]
      | { sessions: RawBackendSession[]; total_count?: number }
    >("/chat/sessions", {
      params: { page, limit },
    });

    const rawList = Array.isArray(response.data)
      ? response.data
      : response.data.sessions || [];
    const sessions = rawList.map(normalizeSession);

    return {
      sessions,
      total_count: sessions.length,
    };
  },

  async createSession(
    request: CreateSessionRequest = {},
  ): Promise<ChatSession> {
    const response = await apiClient.post<RawBackendSession>("/chat/sessions", {
      title: request.title,
      persona_id: request.persona_id,
    });
    return normalizeSession(response.data);
  },

  async getSession(sessionId: string): Promise<ChatSession> {
    const response = await apiClient.get<RawBackendSession>(
      `/chat/sessions/${sessionId}`,
    );
    return normalizeSession(response.data);
  },

  async deleteSession(
    sessionId: string,
  ): Promise<{ message: string; session_id: string }> {
    await apiClient.delete(`/chat/sessions/${sessionId}`);
    return {
      message: "Session deleted",
      session_id: sessionId,
    };
  },

  async getMessages(
    sessionId: string,
    skip: number = 0,
    limit: number = 100,
  ): Promise<ChatMessage[]> {
    const page = Math.floor(skip / limit) + 1;
    const response = await apiClient.get<RawBackendMessage[]>(
      `/chat/sessions/${sessionId}/messages`,
      {
        params: { page, limit },
      },
    );
    return (response.data || []).map(normalizeMessage);
  },

  async sendMessage(
    sessionId: string,
    request: SendMessageRequest,
  ): Promise<SendMessageResponse> {
    const response = await apiClient.post<
      RawBackendMessage | SendMessageResponse
    >(`/chat/sessions/${sessionId}/messages`, {
      content: request.content,
    });

    if ("assistant_message" in response.data) {
      return {
        user_message: normalizeMessage(
          response.data.user_message as unknown as RawBackendMessage,
        ),
        assistant_message: normalizeMessage(
          response.data.assistant_message as unknown as RawBackendMessage,
        ),
        citations: response.data.citations || [],
        detected_topics: response.data.detected_topics || [],
      };
    }

    const assistantMsg = normalizeMessage(response.data as RawBackendMessage);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      message_id: `user-${Date.now()}`,
      session_id: sessionId,
      role: "user",
      content: request.content,
      created_at: new Date().toISOString(),
    };

    return {
      user_message: userMsg,
      assistant_message: assistantMsg,
      citations: assistantMsg.citations || [],
    };
  },

  /**
   * Consumes SSE token stream for real-time typewriter output.
   * Robust to both JSON chunk schemas ({content: "..."}, {chunk: "..."}) and raw SSE text.
   */
  async streamMessage(
    sessionId: string,
    content: string,
    onChunk: (chunk: string) => void,
  ): Promise<void> {
    const token = localStorage.getItem("auth_token");
    const response = await fetch(`/api/chat/sessions/${sessionId}/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ content }),
    });

    if (!response.ok) {
      throw new Error(`Streaming request failed: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error("Unable to initialize response stream reader.");
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const cleanLine = line.trim();
        if (cleanLine.startsWith("data:")) {
          const payload = cleanLine.slice(5).trim();
          if (payload === "[DONE]") continue;

          try {
            const data = JSON.parse(payload);
            const text =
              typeof data === "string"
                ? data
                : (data?.content ??
                  data?.chunk ??
                  data?.text ??
                  data?.delta ??
                  data?.token ??
                  data?.message ??
                  "");
            if (text) {
              onChunk(text);
            }
          } catch {
            // Raw text payload fallback
            if (payload) {
              onChunk(payload);
            }
          }
        }
      }
    }

    // Process any remaining text in the buffer
    if (buffer.trim().startsWith("data:")) {
      const payload = buffer.trim().slice(5).trim();
      if (payload && payload !== "[DONE]") {
        try {
          const data = JSON.parse(payload);
          const text =
            typeof data === "string"
              ? data
              : (data?.content ??
                data?.chunk ??
                data?.text ??
                data?.delta ??
                data?.token ??
                data?.message ??
                "");
          if (text) onChunk(text);
        } catch {
          if (payload) onChunk(payload);
        }
      }
    }
  },
};
