/**
 * src/components/Sidebar.tsx
 * ============================================================================
 * Application Navigation & Chat Session Drawer.
 * Loads live chat sessions, handles new session creation, and provides
 * links to Workspace, Document Vault, Flashcard Decks, and Adaptive Analytics.
 * Strictly adheres to solid brand design system with zero gradients.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";
import { ChatSession } from "../types/api";
import { chatApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import {
  MessageSquare,
  FolderOpen,
  Layers,
  BarChart3,
  Plus,
  Trash2,
  Clock,
  Loader2,
  X,
  Sparkles,
} from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { sessionId: activeSessionId } = useParams<{ sessionId?: string }>();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState<boolean>(true);
  const [isCreatingSession, setIsCreatingSession] = useState<boolean>(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(
    null,
  );

  /**
   * Fetches recent chat sessions from FastAPI backend.
   */
  const loadSessions = useCallback(async () => {
    try {
      setIsLoadingSessions(true);
      const data = await chatApi.listSessions(0, 30);
      setSessions(data.sessions || []);
    } catch {
      // Gracefully fall back to empty list on network or auth errors
      setSessions([]);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions, isAuthenticated, user?.id]);

  /**
   * Creates a new chat session and redirects to its active route.
   */
  const handleCreateSession = () => {
    navigate("/chat");
    onClose();
  };

  /**
   * Deletes a chat session and updates local state optimistically.
   */
  const handleDeleteSession = async (
    e: React.MouseEvent,
    targetSessionId: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      !window.confirm("Are you sure you want to delete this study session?")
    ) {
      return;
    }
    try {
      setDeletingSessionId(targetSessionId);
      await chatApi.deleteSession(targetSessionId);
      setSessions((prev) => prev.filter((s) => s.id !== targetSessionId));
      if (activeSessionId === targetSessionId) {
        navigate("/chat");
      }
    } catch (err) {
      console.error("Failed to delete session:", err);
    } finally {
      setDeletingSessionId(null);
    }
  };

  return (
    <>
      {/* Mobile Drawer Backdrop Overlay */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[#052D1B]/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 w-72 bg-white dark:bg-[#073B25] border-r border-[#DEDCCF] dark:border-[#052D1B] z-50 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Mobile Header Close Button */}
        <div className="lg:hidden p-4 border-b border-[#DEDCCF] dark:border-[#052D1B] flex items-center justify-between">
          <div className="flex items-center space-x-2 text-[#073B25] dark:text-white font-bold">
            <Sparkles className="w-5 h-5 text-[#D6A928]" />
            <span>Study Navigation</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="p-1.5 rounded-lg text-[#777C76] hover:text-[#073B25] dark:hover:text-white hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Action: New Study Session Button */}
        <div className="p-4 flex-shrink-0">
          <button
            type="button"
            onClick={handleCreateSession}
            className="w-full h-11 bg-[#073B25] hover:bg-[#052D1B] text-white font-semibold text-[14px] rounded-xl flex items-center justify-center space-x-2 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4 text-[#D6A928]" strokeWidth={2.5} />
            <span>New Study Session</span>
          </button>
        </div>

        {/* Primary Navigation Links */}
        <div className="px-3 py-2 space-y-1 border-b border-[#DEDCCF] dark:border-[#052D1B]">
          <NavLink
            to="/chat"
            end
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                isActive && !activeSessionId
                  ? "bg-[#B7D82D]/20 text-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] font-semibold"
                  : "text-[#252A26] dark:text-[#F1EBD9] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B]"
              }`
            }
          >
            <MessageSquare className="w-4 h-4 text-[#D6A928]" />
            <span>Conversational Workspace</span>
          </NavLink>

          <NavLink
            to="/documents"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                isActive
                  ? "bg-[#B7D82D]/20 text-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] font-semibold"
                  : "text-[#252A26] dark:text-[#F1EBD9] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B]"
              }`
            }
          >
            <FolderOpen className="w-4 h-4 text-[#D6A928]" />
            <span>Document Vault</span>
          </NavLink>

          <NavLink
            to="/flashcards"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                isActive
                  ? "bg-[#B7D82D]/20 text-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] font-semibold"
                  : "text-[#252A26] dark:text-[#F1EBD9] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B]"
              }`
            }
          >
            <Layers className="w-4 h-4 text-[#D6A928]" />
            <span>Flashcard Decks</span>
          </NavLink>

          <NavLink
            to="/analytics"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                isActive
                  ? "bg-[#B7D82D]/20 text-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] font-semibold"
                  : "text-[#252A26] dark:text-[#F1EBD9] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B]"
              }`
            }
          >
            <BarChart3 className="w-4 h-4 text-[#D6A928]" />
            <span>Adaptive Analytics</span>
          </NavLink>
        </div>

        {/* Session History Header */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div className="flex items-center space-x-1.5 text-[12px] font-bold text-[#777C76] dark:text-[#F1EBD9]/60 uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5 text-[#D6A928]" />
            <span>Recent Sessions</span>
          </div>
          <span className="text-[11px] bg-[#F1EBD9] dark:bg-[#052D1B] text-[#073B25] dark:text-[#B7D82D] px-2 py-0.5 rounded-full font-semibold">
            {sessions.length}
          </span>
        </div>

        {/* Scrollable Session List */}
        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1">
          {isLoadingSessions ? (
            <div className="p-6 flex flex-col items-center justify-center text-[#777C76] space-y-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#D6A928]" />
              <span className="text-xs">Loading sessions...</span>
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-6 text-center text-[#777C76] dark:text-[#F1EBD9]/60 text-xs">
              No previous sessions found. Click &quot;New Study Session&quot; to
              begin.
            </div>
          ) : (
            sessions.map((session) => {
              const isActive = activeSessionId === session.id;
              const isDeleting = deletingSessionId === session.id;
              return (
                <div
                  key={session.id}
                  onClick={() => {
                    navigate(`/chat/${session.id}`);
                    onClose();
                  }}
                  className={`group relative flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] cursor-pointer transition-colors ${
                    isActive
                      ? "bg-[#073B25] text-white font-semibold dark:bg-[#B7D82D] dark:text-[#073B25]"
                      : "text-[#252A26] dark:text-[#F1EBD9] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B]"
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate mr-2">
                    <MessageSquare
                      className={`w-4 h-4 flex-shrink-0 ${
                        isActive
                          ? "text-[#D6A928] dark:text-[#073B25]"
                          : "text-[#777C76]"
                      }`}
                    />
                    <span className="truncate">
                      {session.title || "Untitled Session"}
                    </span>
                  </div>
                  {/* Delete Button (Visible on Hover / Active) */}
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(e, session.id)}
                    disabled={isDeleting}
                    title="Delete session"
                    aria-label={`Delete session ${session.title}`}
                    className={`p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 hover:text-white ${
                      isActive
                        ? "text-white dark:text-[#073B25]"
                        : "text-[#777C76]"
                    }`}
                  >
                    {isDeleting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Info */}
        <div className="p-3 border-t border-[#DEDCCF] dark:border-[#052D1B] bg-[#FAF7ED] dark:bg-[#052D1B] text-center">
          <p className="text-[11px] text-[#777C76] dark:text-[#F1EBD9]/60 font-medium">
            AI Study Assistant &middot; Phase 5
          </p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
