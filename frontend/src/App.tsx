// frontend/src/App.tsx

import React, { Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Link,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ChatPage } from "./pages/ChatPage";
import { FlashcardsPage } from "./pages/FlashcardsPage";
import { DeckInspectorPage } from "./pages/DeckInspectorPage";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { NetworkStatusIndicator } from "./components/NetworkStatusIndicator";
import { PageLoadingFallback } from "./components/PageLoadingFallback";
import { StudySessionPage } from "./pages/StudySessionPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import {
  BookOpen,
  Sparkles,
  Brain,
  CheckCircle2,
  UserCheck,
} from "lucide-react";

const WorkspaceDashboard: React.FC = () => {
  const { user, isGuest } = useAuth();
  return (
    <div className="flex-1 max-w-5xl w-full mx-auto p-6 sm:p-8 flex flex-col justify-center font-sans">
      <div className="bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl p-8 shadow-md">
        <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-[#B7D82D]/15 border border-[#B7D82D]/40 text-[#073B25] dark:text-[#B7D82D] text-xs font-semibold mb-6">
          {isGuest ? (
            <>
              <UserCheck className="w-3.5 h-3.5 text-[#D6A928]" />
              <span>Guest Study Engine Ready (No Login Required)</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B7D82D]" />
              <span>Verified Student Session Active</span>
            </>
          )}
        </div>
        <h2 className="text-2xl font-bold text-[#073B25] dark:text-white mb-2">
          {isGuest
            ? "Welcome to the Conversational Study Assistant!"
            : `Welcome back, ${user?.full_name?.split(" ")[0]}!`}
        </h2>
        <p className="text-[15px] text-[#777C76] dark:text-[#F1EBD9]/80 mb-8 max-w-2xl leading-relaxed">
          {isGuest
            ? "You are studying in Guest Mode. You can ask questions and interact with Socratic AI personas immediately. Create a free account anytime to store vector documents and save learning mastery."
            : "Your credentials have been securely hydrated from FastAPI. Your documents, sessions, and mastery profile are synchronized."}
        </p>
        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="p-4 bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 rounded-xl">
            <div className="text-[#D6A928] mb-2">
              <Brain className="w-5 h-5" />
            </div>
            <div className="text-xs text-[#777C76] dark:text-[#F1EBD9]/60 uppercase tracking-wider font-semibold">
              Active Persona
            </div>
            <div className="text-base font-bold text-[#252A26] dark:text-white mt-1">
              Socratic Tutor
            </div>
          </div>
          <div className="p-4 bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 rounded-xl">
            <div className="text-[#B7D82D] mb-2">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="text-xs text-[#777C76] dark:text-[#F1EBD9]/60 uppercase tracking-wider font-semibold">
              Vector Vault
            </div>
            <div className="text-base font-bold text-[#252A26] dark:text-white mt-1">
              Ready for Ingestion
            </div>
          </div>
          <div className="p-4 bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 rounded-xl">
            <div className="text-[#D6A928] mb-2">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="text-xs text-[#777C76] dark:text-[#F1EBD9]/60 uppercase tracking-wider font-semibold">
              Mastery Engine
            </div>
            <div className="text-base font-bold text-[#252A26] dark:text-white mt-1">
              100% Calibrated
            </div>
          </div>
        </div>
        {isGuest && (
          <div className="p-4 bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#D6A928]/40 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#073B25] dark:text-[#D6A928]">
                Ready to save your study history?
              </p>
              <p className="text-[11px] text-[#777C76] dark:text-[#F1EBD9]/70">
                Enroll free in 30 seconds to persist all chat sessions and
                upload study guides.
              </p>
            </div>
            <Link
              to="/register"
              className="px-4 py-2 bg-[#073B25] dark:bg-[#D6A928] text-white dark:text-[#052D1B] text-xs font-bold rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Create Free Account
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary
      fallbackTitle="Application Initialisation Error"
      fallbackMessage="A critical error occurred while loading the study assistant environment. Please refresh or clear your browser cache."
    >
      <AuthProvider>
        <NetworkStatusIndicator />
        <Router>
          <Suspense
            fallback={
              <PageLoadingFallback message="Loading study workspace..." />
            }
          >
            <Routes>
              {/* Public Authentication Pages */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Master Application Shell */}
              <Route element={<Layout />}>
                <Route
                  path="/chat"
                  element={
                    <ProtectedRoute requireAuth={false}>
                      <ErrorBoundary fallbackTitle="AI Chat Workspace Error">
                        <ChatPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/chat/:sessionId"
                  element={
                    <ProtectedRoute requireAuth={false}>
                      <ErrorBoundary fallbackTitle="AI Chat Session Error">
                        <ChatPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/documents"
                  element={
                    <ProtectedRoute requireAuth={true}>
                      <ErrorBoundary fallbackTitle="Document Library Error">
                        <DocumentsPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <ProtectedRoute requireAuth={true}>
                      <ErrorBoundary fallbackTitle="Analytics View Error">
                        <WorkspaceDashboard />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/flashcards"
                  element={
                    <ProtectedRoute requireAuth={false}>
                      <ErrorBoundary fallbackTitle="Flashcard Decks Error">
                        <FlashcardsPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/flashcards/deck/:deckId"
                  element={
                    <ProtectedRoute requireAuth={false}>
                      <ErrorBoundary fallbackTitle="Deck Inspector Error">
                        <DeckInspectorPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  }
                />
              </Route>

              {/* Distraction-Free Study Session Surface */}
              <Route
                path="/flashcards/:deckId/study"
                element={
                  <ProtectedRoute requireAuth={false}>
                    <ErrorBoundary fallbackTitle="Study Session Error">
                      <StudySessionPage />
                    </ErrorBoundary>
                  </ProtectedRoute>
                }
              />

              {/* Default Redirection to Chat Workspace */}
              <Route path="/" element={<Navigate to="/chat" replace />} />

              {/* Catch-All 404 Route */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
