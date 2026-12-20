/**
 * src/pages/LoginPage.tsx
 * ============================================================================
 * AI Study Assistant - Login View
 * Applies Forest Green, Gold, Lime Green, and Warm Ivory visual theme.
 * ============================================================================
 */

import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  BookOpen,
  Leaf,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  LogIn,
} from "lucide-react";

export const LoginPage: React.FC = () => {
  const { login, error, clearError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError(null);

    if (!email.trim() || !password.trim()) {
      setValidationError("Please enter both your email address and password.");
      return;
    }

    try {
      setIsSubmitting(true);
      await login({ email: email.trim(), password });
      navigate("/chat");
    } catch {
      // Error handled by AuthContext
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeErrorMessage = validationError || error;

  return (
    <div className="min-h-screen bg-[#FAF7ED] dark:bg-[#052D1B] text-[#252A26] dark:text-[#FAF7ED] flex items-center justify-center p-0 sm:p-6 font-sans">
      <div className="w-full max-w-[440px] bg-[#FAF7ED] dark:bg-[#073B25] sm:rounded-2xl sm:border sm:border-[#DEDCCF] dark:sm:border-[#052D1B] sm:shadow-xl overflow-hidden min-h-screen sm:min-h-0 flex flex-col">
        {/* Upper Branding Section: Forest Green with Solid Layered Curves */}
        <div className="relative bg-[#073B25] pt-10 pb-14 px-6 text-center select-none">
          {/* Book + Leaf Logo Mark */}
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#052D1B] border border-[#D6A928]/40 mb-4 relative">
            <BookOpen className="w-8 h-8 text-[#D6A928]" strokeWidth={2} />
            <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#073B25] border border-[#B7D82D] flex items-center justify-center">
              <Leaf className="w-3.5 h-3.5 text-[#B7D82D]" strokeWidth={2.5} />
            </div>
          </div>

          <h1 className="text-[28px] font-bold tracking-tight text-white leading-tight">
            AI Study Assistant
          </h1>
          <p className="text-[13px] font-medium text-[#F1EBD9]/80 tracking-wider uppercase mt-1">
            Conversational Learning Platform
          </p>

          {/* Solid Layered Curved Lower Edge (Zero Gradients) */}
          <div className="absolute bottom-0 left-0 right-0 w-full overflow-hidden leading-none">
            <svg
              viewBox="0 0 500 50"
              preserveAspectRatio="none"
              className="w-full h-9 sm:h-11 block"
            >
              <path
                d="M0,15 C150,55 350,-10 500,25 L500,50 L0,50 Z"
                fill="#D6A928"
              />
              <path
                d="M0,26 C180,55 320,5 500,34 L500,50 L0,50 Z"
                fill="#B7D82D"
              />
              <path
                d="M0,36 C200,56 340,18 500,42 L500,50 L0,50 Z"
                className="fill-[#FAF7ED] dark:fill-[#073B25]"
              />
            </svg>
          </div>
        </div>

        {/* Form Section */}
        <div className="flex-1 bg-[#FAF7ED] dark:bg-[#073B25] px-6 sm:px-8 pt-4 pb-8">
          <div className="mb-6">
            <h2 className="text-[24px] font-bold text-[#073B25] dark:text-white leading-snug">
              Welcome Back
            </h2>
            <p className="text-[14px] text-[#777C76] dark:text-[#F1EBD9]/70 mt-1">
              Sign in to resume your active study sessions.
            </p>
          </div>

          {activeErrorMessage && (
            <div className="mb-5 p-3.5 bg-white dark:bg-[#052D1B] border border-red-600 rounded-xl flex items-start space-x-3 text-red-700 dark:text-red-300">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
              <span className="text-[14px] leading-snug font-medium">
                {activeErrorMessage}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Address */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#777C76]">
                  <Mail className="w-5 h-5" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full h-12 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-4 text-[15px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#777C76]">
                  <Lock className="w-5 h-5" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-12 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-12 text-[15px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#777C76] hover:text-[#073B25] dark:hover:text-[#B7D82D] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Sign In Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 mt-2 bg-[#073B25] hover:bg-[#052D1B] text-white font-semibold text-[15px] rounded-xl flex items-center justify-center space-x-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-[#B7D82D]" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-[#D6A928]" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {/* Registration Navigation */}
          <div className="mt-8 pt-6 border-t border-[#DEDCCF] dark:border-[#777C76]/30 text-center">
            <p className="text-[14px] text-[#777C76] dark:text-[#F1EBD9]/80">
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#073B25] dark:text-[#B7D82D] hover:underline"
              >
                Register Here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
