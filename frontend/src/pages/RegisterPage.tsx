/**
 * src/pages/RegisterPage.tsx
 * ============================================================================
 * AI Study Assistant - Registration View
 * Retains full user registration functionality (including role selection)
 * wrapped in Forest Green, Gold, Lime Green, and Warm Ivory styling.
 * ============================================================================
 */

import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { UserRole } from "../types/api";
import {
  BookOpen,
  Leaf,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from "lucide-react";

export const RegisterPage: React.FC = () => {
  const { register, error, clearError } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError(null);

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setValidationError("Please complete all required fields.");
      return;
    }

    if (password.length < 8) {
      setValidationError("Password must be at least 8 characters in length.");
      return;
    }

    if (password !== confirmPassword) {
      setValidationError("Passwords do not match. Please verify both fields.");
      return;
    }

    try {
      setIsSubmitting(true);
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
      });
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
        <div className="relative bg-[#073B25] pt-9 pb-14 px-6 text-center select-none">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#052D1B] border border-[#D6A928]/40 mb-3.5 relative">
            <BookOpen className="w-8 h-8 text-[#D6A928]" strokeWidth={2} />
            <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#073B25] border border-[#B7D82D] flex items-center justify-center">
              <Leaf className="w-3.5 h-3.5 text-[#B7D82D]" strokeWidth={2.5} />
            </div>
          </div>

          <h1 className="text-[28px] font-bold tracking-tight text-white leading-tight">
            AI Study Assistant
          </h1>
          <p className="text-[13px] font-medium text-[#F1EBD9]/80 tracking-wider uppercase mt-1 pb-4">
            Create Your Account
          </p>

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
        <div className="flex-1 bg-[#FAF7ED] dark:bg-[#073B25] px-6 sm:px-8 pt-3 pb-8">
          <div className="mb-5">
            <h2 className="text-[24px] font-bold text-[#073B25] dark:text-white leading-snug">
              Student Enrollment
            </h2>
            <p className="text-[14px] text-[#777C76] dark:text-[#F1EBD9]/70 mt-1">
              Set up your profile to enable personalized adaptive learning.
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

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#777C76]">
                  <User className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-11 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-4 text-[14px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
                />
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1">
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
                  placeholder="alex.morgan@university.edu"
                  className="w-full h-11 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-4 text-[14px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
                />
              </div>
            </div>

            {/* Role Selection (Student vs Instructor) */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1">
                Account Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("student")}
                  className={`h-10 rounded-xl border text-[13px] font-semibold transition-colors flex items-center justify-center space-x-2 ${
                    role === "student"
                      ? "bg-[#073B25] text-white border-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] dark:border-[#B7D82D]"
                      : "bg-white dark:bg-[#052D1B] text-[#777C76] border-[#DEDCCF] dark:border-[#777C76]/40"
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 ${role === "student" ? "opacity-100" : "opacity-30"}`}
                  />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRole("admin")}
                  className={`h-10 rounded-xl border text-[13px] font-semibold transition-colors flex items-center justify-center space-x-2 ${
                    role === "admin"
                      ? "bg-[#073B25] text-white border-[#073B25] dark:bg-[#B7D82D] dark:text-[#073B25] dark:border-[#B7D82D]"
                      : "bg-white dark:bg-[#052D1B] text-[#777C76] border-[#DEDCCF] dark:border-[#777C76]/40"
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 ${role === "admin" ? "opacity-100" : "opacity-30"}`}
                  />
                  <span>Instructor</span>
                </button>
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1">
                Password (min 8 chars)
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
                  className="w-full h-11 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-12 text-[14px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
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

            {/* Confirm Password */}
            <div>
              <label className="block text-xs font-semibold text-[#777C76] dark:text-[#F1EBD9]/70 uppercase tracking-wider mb-1">
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#777C76]">
                  <Lock className="w-5 h-5" />
                </div>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/40 rounded-xl pl-12 pr-12 text-[14px] text-[#252A26] dark:text-white placeholder-[#777C76] focus:outline-none focus:border-[#B7D82D] focus:ring-2 focus:ring-[#B7D82D]/30 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-[#777C76] hover:text-[#073B25] dark:hover:text-[#B7D82D] transition-colors"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Register Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 mt-2 bg-[#073B25] hover:bg-[#052D1B] text-white font-semibold text-[15px] rounded-xl flex items-center justify-center space-x-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-[#B7D82D]" />
                  <span>Enrolling Account...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 text-[#D6A928]" />
                  <span>Complete Enrollment</span>
                </>
              )}
            </button>
          </form>

          {/* Login Navigation */}
          <div className="mt-6 pt-5 border-t border-[#DEDCCF] dark:border-[#777C76]/30 text-center">
            <p className="text-[14px] text-[#777C76] dark:text-[#F1EBD9]/80">
              Already enrolled?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#073B25] dark:text-[#B7D82D] hover:underline"
              >
                Sign In to Dashboard
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
