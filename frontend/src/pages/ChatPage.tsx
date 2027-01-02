/**
 * src/pages/ChatPage.tsx
 * ============================================================================
 * Socratic Conversational Study Workspace Page.
 * Coordinates real-time chat, deferred session creation, and RAG citations.
 * Supports all 5 backend AI Tutor Persona Strategies (Default: Peer Study Buddy).
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { chatApi } from "../api/services";
import { ChatMessage, RAGCitation } from "../types/api";
import { MessageBubble } from "../components/MessageBubble";
import { ChatInput } from "../components/ChatInput";
import { useAuth } from "../context/AuthContext";
import {
  PersonaSelector,
  PersonaId,
  PERSONA_REGISTRY,
} from "../components/PersonaSelector";
import { AdaptiveMasteryBar } from "../components/AdaptiveMasteryBar";
import { CitationInspectorDrawer } from "../components/CitationInspectorDrawer";
import { computeMasteryEstimate } from "../utils/mastery";
import {
  MessageSquare,
  Sparkles,
  Loader2,
  AlertCircle,
  HelpCircle,
  Code,
  Lightbulb,
  X,
  RefreshCw,
} from "lucide-react";

export const ChatPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionTitle, setSessionTitle] = useState<string>("New Study Session");
  const [activePersona, setActivePersona] = useState<PersonaId>("study_buddy");
  const [isLoadingSession, setIsLoadingSession] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<RAGCitation | null>(
    null,
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isNewSessionCreationRef = useRef(false);
  const prevAuthRef = useRef(isAuthenticated);

  /**
   * Auto-scroll viewport to the newest message.
   */
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  /**
   * Fetch chat history when sessionId parameter changes.
   */
  const loadSession = useCallback(async (id: string) => {
    try {
      setIsLoadingSession(true);
      setErrorMessage(null);
      const [sessionData, messagesData] = await Promise.all([
        chatApi.getSession(id),
        chatApi.getMessages(id, 0, 100),
      ]);

      setSessionTitle(sessionData.title || "Study Session");
      if (
        sessionData.persona_id &&
        sessionData.persona_id in PERSONA_REGISTRY
      ) {
        setActivePersona(sessionData.persona_id as PersonaId);
      }

      const loadedMessages = Array.isArray(messagesData)
        ? messagesData
        : (messagesData as { messages?: ChatMessage[] })?.messages || [];
      setMessages(loadedMessages);
      setTimeout(() => scrollToBottom("auto"), 50);
    } catch {
      setErrorMessage(
        "Failed to load study session. It may have been deleted.",
      );
    } finally {
      setIsLoadingSession(false);
    }
  }, []);

  /**
   * Load session on mount or when sessionId changes, or reset for new conversation.
   * Suppresses database fetch if the URL update was triggered by active session creation.
   */
  useEffect(() => {
    if (sessionId) {
      if (isNewSessionCreationRef.current) {
        // Suppress DB fetch during initial streaming of a new session
        isNewSessionCreationRef.current = false;
        return;
      }
      loadSession(sessionId);
    } else {
      // Standby state for new conversation
      setSessionTitle("New Study Session");
      setActivePersona("study_buddy");
      setMessages([]);
      setErrorMessage(null);
    }
  }, [sessionId, loadSession]);

  /**
   * Clear conversation state ONLY on actual transition from Authenticated -> Logged Out.
   * Does NOT reset guest users who are creating or browsing sessions.
   */
  useEffect(() => {
    if (prevAuthRef.current && !isAuthenticated && sessionId) {
      setMessages([]);
      setSessionTitle("New Study Session");
      navigate("/chat", { replace: true });
    }
    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, sessionId, navigate]);

  /**
   * Scroll down when new messages arrive or when waiting for inference.
   */
  useEffect(() => {
    scrollToBottom("smooth");
  }, [messages, isSending]);

  /**
   * Dispatches user message, handling deferred session creation if on /chat.
   */
  const handleSendMessage = async (content: string) => {
    setErrorMessage(null);
    let currentSessionId = sessionId;

    // 1. Optimistic user message rendering
    const optimisticId = `optimistic-${Date.now()}`;
    const optimisticMessage: ChatMessage = {
      id: optimisticId,
      message_id: optimisticId,
      session_id: currentSessionId || "pending",
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };

    // 2. Prepare placeholder assistant message for streaming tokens
    const assistantMessageId = `asst-${Date.now()}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMessageId,
      message_id: assistantMessageId,
      session_id: currentSessionId || "pending",
      role: "assistant",
      content: "",
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMessage, assistantPlaceholder]);

    try {
      setIsSending(true);

      // 3. Deferred Session Creation: If no session exists yet, create it now
      if (!currentSessionId) {
        isNewSessionCreationRef.current = true;
        const titleSnippet =
          content.length > 32 ? `${content.slice(0, 32)}...` : content;
        const newSession = await chatApi.createSession({
          title: titleSnippet,
          persona_id: activePersona,
        });

        currentSessionId = newSession.session_id || newSession.id;
        setSessionTitle(newSession.title);

        // Update URL to /chat/:sessionId without triggering useEffect message reload
        navigate(`/chat/${currentSessionId}`, { replace: true });
      }

      // 4. Stream response chunks via SSE
      await chatApi.streamMessage(
        currentSessionId,
        content,
        (chunk: string) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? { ...msg, content: msg.content + chunk }
                : msg,
            ),
          );
        },
      );
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Unable to generate response. Please try again.";
      setErrorMessage(errorMsg);
      setLastFailedPrompt(content);

      // Clean up empty assistant placeholder if streaming failed before any tokens arrived
      setMessages((prev) =>
        prev.filter(
          (msg) => msg.id !== assistantMessageId || msg.content.length > 0,
        ),
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSuggestedPrompt = (prompt: string) => {
    handleSendMessage(prompt);
  };

  const activePersonaMeta =
    PERSONA_REGISTRY[activePersona] || PERSONA_REGISTRY.study_buddy;

  return (
    <div className="flex-1 flex flex-col h-full max-h-full max-w-5xl w-full mx-auto p-2 sm:p-4 font-sans overflow-hidden min-h-0">
      {/* 1. Header Toolbar with Persona Selector & Adaptive Mastery */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-white border border-[#DEDCCF] rounded-2xl shadow-xs mb-3 flex-shrink-0 gap-3">
        {/* Left: Session Title & Vector Grounding Status */}
        <div className="flex items-center space-x-3 truncate min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928] flex-shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="truncate">
            <h2 className="text-sm font-bold text-[#073B25] truncate leading-tight">
              {sessionTitle}
            </h2>
            <p className="text-[11px] text-[#777C76] flex items-center space-x-1">
              <span className="text-[#073B25] font-semibold">RAG Grounded</span>
              <span className="text-[#D6A928]">•</span>
              <span className="truncate">{messages.length} exchanges</span>
            </p>
          </div>
        </div>

        {/* Right: AI Persona Strategy Dock & Live Adaptive Mastery Bar */}
        <div className="flex items-center space-x-3 flex-shrink-0">
          <AdaptiveMasteryBar
            compact
            score={computeMasteryEstimate(messages)}
            topic={sessionTitle}
          />
          <PersonaSelector
            activePersonaId={activePersona}
            onSelectPersona={(personaId) => setActivePersona(personaId)}
            disabled={isSending}
          />
        </div>
      </div>

      {/* 2. Error Banner */}
      {errorMessage && (
        <div className="p-3 bg-white border border-red-600 rounded-xl flex items-center space-x-2 text-red-600 text-xs mb-3 flex-shrink-0">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="flex-1 font-medium">{errorMessage}</span>
          {lastFailedPrompt && (
            <button
              type="button"
              onClick={() => {
                const promptToRetry = lastFailedPrompt;
                setLastFailedPrompt(null);
                setErrorMessage(null);
                handleSendMessage(promptToRetry);
              }}
              disabled={isSending}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#073B25] text-[#FAF7ED] hover:bg-[#052D1B] font-semibold text-xs transition-colors shrink-0"
            >
              <RefreshCw className="w-3 h-3 stroke-[2.2]" />
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setLastFailedPrompt(null);
            }}
            className="p-1 hover:text-red-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Messages Stream Scroll Container */}
      <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-2 space-y-2 rounded-2xl bg-white/60 border border-[#DEDCCF]/60">
        {isLoadingSession ? (
          <div className="h-full flex flex-col items-center justify-center space-y-2 text-[#777C76]">
            <Loader2 className="w-7 h-7 animate-spin text-[#D6A928]" />
            <p className="text-xs font-medium">Retrieving study session...</p>
          </div>
        ) : messages.length === 0 ? (
          /* Empty State: Suggested Prompt Starters */
          <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#FAF7ED] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928]">
              <Sparkles className="w-7 h-7 text-[#D6A928]" />
            </div>

            <div className="max-w-md space-y-1.5">
              <h3 className="text-lg font-bold text-[#073B25]">
                How can I guide your study today?
              </h3>
              <p className="text-xs text-[#777C76] leading-relaxed">
                Currently studying in{" "}
                <span className="font-bold text-[#073B25]">
                  {activePersonaMeta.name}
                </span>{" "}
                mode. Ask questions, clarify theorems, or ground discussions in
                your Document Vault.
              </p>
            </div>

            {/* Prompt Starter Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl text-left">
              <button
                type="button"
                onClick={() =>
                  handleSuggestedPrompt(
                    "Can you explain the main concept of my uploaded study notes?",
                  )
                }
                className="p-3 rounded-xl bg-white border border-[#DEDCCF] hover:border-[#D6A928] text-xs space-y-1.5 transition-all text-left"
              >
                <div className="flex items-center space-x-1.5 text-[#073B25] font-bold">
                  <Lightbulb className="w-3.5 h-3.5 text-[#D6A928]" />
                  <span>Explain Concepts</span>
                </div>
                <p className="text-[#777C76] text-[11px] leading-snug">
                  Break down difficult textbook formulas and theorems
                  step-by-step.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleSuggestedPrompt(
                    "Quiz me with 3 challenging questions from my documents.",
                  )
                }
                className="p-3 rounded-xl bg-white border border-[#DEDCCF] hover:border-[#073B25] text-xs space-y-1.5 transition-all text-left"
              >
                <div className="flex items-center space-x-1.5 text-[#073B25] font-bold">
                  <HelpCircle className="w-3.5 h-3.5 text-[#073B25]" />
                  <span>Socratic Quiz</span>
                </div>
                <p className="text-[#777C76] text-[11px] leading-snug">
                  Test your mastery through active recall and guided Socratic
                  questions.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleSuggestedPrompt(
                    "Review this code implementation and explain its time complexity:",
                  )
                }
                className="p-3 rounded-xl bg-white border border-[#DEDCCF] hover:border-[#D6A928] text-xs space-y-1.5 transition-all text-left"
              >
                <div className="flex items-center space-x-1.5 text-[#073B25] font-bold">
                  <Code className="w-3.5 h-3.5 text-[#D6A928]" />
                  <span>Code & Complexity</span>
                </div>
                <p className="text-[#777C76] text-[11px] leading-snug">
                  Inspect algorithms, verify edge cases, and analyze Big-O
                  complexity.
                </p>
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id || msg.message_id}
              message={msg}
              onCitationClick={(citation) => setActiveCitation(citation)}
            />
          ))
        )}

        {/* Live Thinking Indicator Bubble */}
        {isSending && (
          <div className="flex items-center space-x-2.5 p-3 rounded-2xl bg-white border border-[#DEDCCF] w-fit shadow-xs animate-pulse">
            <Sparkles className="w-4 h-4 text-[#D6A928] animate-spin" />
            <span className="text-xs font-semibold text-[#073B25]">
              {activePersonaMeta.name} is searching notes and formulating
              thoughts...
            </span>
          </div>
        )}

        {/* Bottom DOM Anchor for Auto-Scrolling */}
        <div ref={messagesEndRef} className="h-0 w-full" />
      </div>

      {/* 4. Bottom Input Bar */}
      <div className="mt-3 flex-shrink-0">
        <ChatInput onSendMessage={handleSendMessage} isSending={isSending} />
      </div>

      {/* 5. Citation Detail Slide-Over Drawer */}
      <CitationInspectorDrawer
        citation={activeCitation}
        onClose={() => setActiveCitation(null)}
        onOpenVault={() => navigate("/documents")}
      />
    </div>
  );
};

export default ChatPage;
