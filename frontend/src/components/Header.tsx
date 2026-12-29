/**
 * src/components/Header.tsx
 * ============================================================================
 * Top Application Navigation Bar.
 * Features BookOpen + Leaf logo, student/guest badge, theme switcher & auth CTA.
 * ============================================================================
 */

import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  BookOpen,
  Leaf,
  Menu,
  Sun,
  Moon,
  LogOut,
  LogIn,
  UserPlus,
  User as UserIcon,
} from "lucide-react";

interface HeaderProps {
  onToggleSidebar: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  darkMode,
  onToggleDarkMode,
}) => {
  const { user, isAuthenticated, isGuest, logout } = useAuth();

  return (
    <header className="bg-[#073B25] text-white px-4 sm:px-6 py-3.5 shadow-sm flex items-center justify-between sticky top-0 z-30 select-none">
      {/* Left: Mobile Menu Trigger & Logo */}
      <div className="flex items-center space-x-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation drawer"
          className="lg:hidden p-2 rounded-xl bg-[#052D1B] text-[#F1EBD9] hover:text-[#B7D82D] transition-colors focus:outline-none"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center relative flex-shrink-0">
            <BookOpen className="w-5 h-5 text-[#D6A928]" strokeWidth={2} />
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#073B25] border border-[#B7D82D] flex items-center justify-center">
              <Leaf className="w-2.5 h-2.5 text-[#B7D82D]" strokeWidth={2.5} />
            </div>
          </div>

          <div>
            <h1 className="font-bold text-white text-[17px] tracking-tight leading-tight">
              AI Study Assistant
            </h1>
            <p className="text-[11px] text-[#B7D82D] font-medium tracking-wide">
              {isGuest
                ? "Guest Study Session"
                : "Conversational Learning Platform"}
            </p>
          </div>
        </div>
      </div>

      {/* Right: Theme Toggle & Profile / Guest Actions */}
      <div className="flex items-center space-x-2.5 sm:space-x-3">
        {/* Theme Toggle 
        <button
          type="button"
          onClick={onToggleDarkMode}
          title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          aria-label={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="p-2 rounded-xl bg-[#052D1B] text-[#D6A928] hover:text-white border border-[#D6A928]/30 transition-colors focus:outline-none"
        >
          {darkMode ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      */}
        {isAuthenticated ? (
          <>
            {/* Authenticated User Pill */}
            <div className="hidden sm:flex items-center space-x-2.5 bg-[#052D1B] border border-[#DEDCCF]/15 rounded-xl px-3 py-1.5">
              <div className="w-6 h-6 rounded-lg bg-[#073B25] border border-[#B7D82D]/40 flex items-center justify-center text-[#B7D82D]">
                <UserIcon className="w-3.5 h-3.5" />
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-white leading-tight">
                  {user?.full_name || "Student"}
                </p>
                <p className="text-[10px] text-[#F1EBD9]/70 capitalize leading-tight">
                  {user?.role || "Student"} Account
                </p>
              </div>
            </div>

            {/* Sign Out */}
            <button
              type="button"
              onClick={logout}
              title="Sign out of your account"
              className="bg-[#052D1B] hover:bg-[#052D1B]/80 text-[#F1EBD9] hover:text-[#D6A928] text-xs font-semibold py-2 px-3 rounded-xl border border-[#DEDCCF]/20 flex items-center space-x-1.5 transition-colors focus:outline-none"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </>
        ) : (
          /* Guest Mode Actions: Sign In & Register */
          <div className="flex items-center space-x-2">
            <Link
              to="/login"
              className="text-xs font-semibold py-2 px-3 rounded-xl bg-[#052D1B] text-[#F1EBD9] hover:text-[#B7D82D] border border-[#DEDCCF]/15 flex items-center space-x-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign In</span>
            </Link>
            <Link
              to="/register"
              className="text-xs font-semibold py-2 px-3 rounded-xl bg-[#D6A928] hover:bg-[#D6A928]/90 text-[#052D1B] flex items-center space-x-1.5 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
