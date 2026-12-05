import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Cpu,
  FileText,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";

// 1. TypeScript Interface defining the shape of FastAPI's resilience response
interface ResilienceStatus {
  circuit_state?: string;
  failure_count?: number;
  is_healthy?: boolean;
  status?: string;
  [key: string]: unknown;
}

export function App() {
  // 2. React State Hooks (Memory of the component)
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [backendConnected, setBackendConnected] = useState<boolean | null>(
    null,
  );
  const [resilienceData, setResilienceData] = useState<ResilienceStatus | null>(
    null,
  );
  const [checking, setChecking] = useState<boolean>(false);

  // 3. Side Effect: Sync Dark Mode state with the HTML document root
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [darkMode]);

  // 4. Async Function: Ping FastAPI's public resilience endpoint via Vite Proxy
  const checkBackendConnection = async () => {
    setChecking(true);
    try {
      const response = await fetch("/api/chat/resilience/status");
      if (response.ok) {
        const data = await response.json();
        setResilienceData(data);
        setBackendConnected(true);
      } else {
        setBackendConnected(false);
      }
    } catch {
      setBackendConnected(false);
      setResilienceData(null);
    } finally {
      setChecking(false);
    }
  };

  // 5. Side Effect: Check backend connection once when App first loads
  useEffect(() => {
    checkBackendConnection();
  }, []);

  // 6. Data array for rendering our Feature Architecture cards cleanly
  const features = [
    {
      icon: Brain,
      title: "5 Pedagogical Personas",
      description:
        "Switch dynamically between Socratic, Feynman, Exam Cram, Strict Examiner, and Study Buddy.",
      badge: "Phase 8",
    },
    {
      icon: FileText,
      title: "Multi-Format RAG Vault",
      description:
        "Ingest PDF, DOCX, TXT, and Markdown notes with recursive semantic chunking & vector search.",
      badge: "Phase 6 & 7",
    },
    {
      icon: Cpu,
      title: "Adaptive ZPD Mastery",
      description:
        "Exponential Moving Average (EMA) tracking adjusts explanation depth from Beginner to Advanced.",
      badge: "Phase 8",
    },
    {
      icon: ShieldCheck,
      title: "Prompt Injection Guardrails",
      description:
        "Multi-layered heuristic security engine blocks jailbreaks and system instruction leaks.",
      badge: "Phase 8",
    },
  ];

  // 7. Declarative JSX UI returned by the component
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-md shadow-brand-600/30">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight flex items-center gap-2">
                AI Study Assistant
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300">
                  v1.0 PWA
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conversational Learning Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Live Backend Connectivity Pill */}
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                backendConnected === null
                  ? "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  : backendConnected
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300"
              }`}
            >
              {backendConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                  <span>FastAPI Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                  <span>Backend Offline / Standby</span>
                </>
              )}
              <button
                onClick={checkBackendConnection}
                disabled={checking}
                title="Refresh backend connection"
                className="ml-1 hover:opacity-75 transition-opacity"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Hero Banner */}
        <section className="rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 text-white shadow-xl">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Phase 4 — Lesson 1: Frontend Design System Active</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Your Intelligent Study Workspace is Taking Shape
            </h2>
            <p className="text-brand-100 text-sm sm:text-base leading-relaxed">
              Built with React 18, TypeScript, Vite, and Tailwind CSS. This
              frontend connects directly to your 156-test FastAPI backend via
              Vite&apos;s reverse proxy.
            </p>
          </div>
        </section>

        {/* Feature Architecture Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {features.map((feat) => {
            const IconComponent = feat.icon;
            return (
              <div
                key={feat.title}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-brand-500/50 transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2.5 rounded-lg bg-brand-50 dark:bg-brand-950/80 text-brand-600 dark:text-brand-400">
                    <IconComponent className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {feat.badge}
                  </span>
                </div>
                <h3 className="font-semibold text-base mb-1">{feat.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </section>

        {/* Live Telemetry & Proxy Diagnostic Card */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-brand-500" />
              Vite Reverse Proxy & AI Resilience Telemetry
            </h3>
            <span className="text-xs font-mono text-slate-400">
              GET /api/chat/resilience/status
            </span>
          </div>

          {backendConnected ? (
            <pre className="p-4 rounded-lg bg-slate-950 text-emerald-400 font-mono text-xs overflow-x-auto">
              {JSON.stringify(resilienceData, null, 2)}
            </pre>
          ) : (
            <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p className="font-medium text-slate-800 dark:text-slate-200">
                FastAPI server is not currently running on port 8000 (or is in
                standby).
              </p>
              <p>
                Start your backend in a second terminal with:{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono">
                  uvicorn app.main:app --reload
                </code>{" "}
                and click the refresh icon in the header!
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
