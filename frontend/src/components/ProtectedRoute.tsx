/**
 * src/components/ProtectedRoute.tsx
 * ============================================================================
 * Flexible Access Guard Component.
 * Supports both Authenticated Students and Guest Mode. Gated routes
 * prompt guests to sign in or register without breaking their workflow.
 * ============================================================================
 */

import React from "react";
import { Navigate, Outlet, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BookOpen, Leaf, Loader2, Lock, UserPlus, LogIn } from "lucide-react";

interface ProtectedRouteProps {
  children?: React.ReactNode;
  requireAuth?: boolean; // Set true for features that strictly require account (e.g. Doc Vault)
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAuth = false,
}) => {
  const { isAuthenticated, isGuest, isLoading } = useAuth();

  // 1. Loading Barrier during Cold Hydration
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7ED] dark:bg-[#052D1B] flex flex-col items-center justify-center p-4">
        <div className="p-8 bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl flex flex-col items-center max-w-sm w-full shadow-lg">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#073B25] border border-[#D6A928]/40 mb-4 relative">
            <BookOpen className="w-7 h-7 text-[#D6A928]" />
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#052D1B] border border-[#B7D82D] flex items-center justify-center">
              <Leaf className="w-3 h-3 text-[#B7D82D]" />
            </div>
          </div>
          <div className="flex items-center space-x-2.5 text-[#073B25] dark:text-white font-semibold text-[16px] mb-1">
            <Loader2 className="w-5 h-5 text-[#D6A928] animate-spin" />
            <span>AI Study Assistant</span>
          </div>
          <p className="text-[13px] text-[#777C76] dark:text-[#F1EBD9]/70 text-center">
            Initializing workspace...
          </p>
        </div>
      </div>
    );
  }

  // 2. Gated Feature Check (Strict Auth Required e.g., Document Vault / Profile)
  if (requireAuth && !isAuthenticated) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl p-8 text-center shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-[#052D1B] border border-[#D6A928]/40 text-[#D6A928] mx-auto flex items-center justify-center mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-[22px] font-bold text-[#073B25] dark:text-white mb-2">
            Account Required
          </h2>
          <p className="text-[14px] text-[#777C76] dark:text-[#F1EBD9]/80 mb-6 leading-relaxed">
            This feature requires a free account to securely store your private
            vector documents and learning history.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/register"
              className="flex-1 h-11 bg-[#073B25] hover:bg-[#052D1B] text-white font-semibold text-[14px] rounded-xl flex items-center justify-center space-x-2 transition-colors"
            >
              <UserPlus className="w-4 h-4 text-[#D6A928]" />
              <span>Register Free</span>
            </Link>
            <Link
              to="/login"
              className="flex-1 h-11 bg-[#FAF7ED] dark:bg-[#052D1B] text-[#073B25] dark:text-[#FAF7ED] border border-[#DEDCCF] dark:border-[#777C76]/30 font-semibold text-[14px] rounded-xl flex items-center justify-center space-x-2 hover:bg-[#F1EBD9] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. Permitted Access (Authenticated Student or Guest Mode)
  if (!isAuthenticated && !isGuest) {
    return <Navigate to="/login" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default ProtectedRoute;
