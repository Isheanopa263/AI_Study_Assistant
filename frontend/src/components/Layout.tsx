/**
 * src/components/Layout.tsx
 * ============================================================================
 * Master Responsive Layout Container with Guest Notification Banner.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { Outlet, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Sparkles, UserPlus, X } from "lucide-react";

export const Layout: React.FC = () => {
  const { isGuest, isAuthenticated } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [dismissBanner, setDismissBanner] = useState<boolean>(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return (
      localStorage.getItem("theme") === "dark" ||
      (!("theme" in localStorage) &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)
    );
  });

  const location = useLocation();

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#FAF7ED] dark:bg-[#052D1B] text-[#252A26] dark:text-[#FAF7ED] flex flex-col font-sans transition-colors duration-150">
      {/* 1. Global Navigation Header (Fixed height, no shrink) */}
      <div className="flex-shrink-0">
        <Header
          onToggleSidebar={toggleSidebar}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
        />
      </div>

      {/* 2. Guest Mode Notice Banner */}
      {isGuest && !isAuthenticated && !dismissBanner && (
        <div className="flex-shrink-0 bg-[#052D1B] text-[#FAF7ED] border-b border-[#D6A928]/40 px-4 py-2 text-xs flex items-center justify-between select-none">
          <div className="flex items-center space-x-2 truncate">
            <Sparkles className="w-3.5 h-3.5 text-[#D6A928] flex-shrink-0" />
            <span className="truncate">
              <strong>Guest Study Mode:</strong> Your session is active, but
              notes are not saved permanently.
            </span>
          </div>
          <div className="flex items-center space-x-3 flex-shrink-0 pl-2">
            <Link
              to="/register"
              className="text-[#D6A928] hover:text-[#B7D82D] font-bold underline flex items-center space-x-1"
            >
              <UserPlus className="w-3 h-3" />
              <span>Save Progress</span>
            </Link>
            <button
              type="button"
              onClick={() => setDismissBanner(true)}
              aria-label="Dismiss guest notice"
              className="text-[#777C76] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3. Main Workspace Shell: Independent Flex Boundaries */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 flex flex-col overflow-hidden min-h-0 min-w-0 relative bg-[#FAF7ED] dark:bg-[#052D1B]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
