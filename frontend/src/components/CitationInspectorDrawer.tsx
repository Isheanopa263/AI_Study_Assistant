/**
 * src/components/CitationInspectorDrawer.tsx
 * ============================================================================
 * RAG Citation Inspector Slide-Over Drawer.
 * Displays retrieved source passages with similarity confidence meters.
 * Grounded verification surface for Retrieval-Augmented Generation answers.
 * ============================================================================
 */

import React, { useEffect } from "react";
import {
  BookOpen,
  X,
  Layers,
  Gauge,
  FileSearch,
  ShieldCheck,
  FolderOpen,
} from "lucide-react";
import { RAGCitation } from "../types/api";

interface CitationInspectorDrawerProps {
  citation: RAGCitation | null;
  onClose: () => void;
  onOpenVault?: () => void;
}

interface ConfidenceTier {
  label: string;
  barColor: string;
  badgeBg: string;
  textColor: string;
}

/**
 * Maps a 0-100 cosine similarity score to a pedagogical trust tier.
 */
const getConfidenceTier = (score: number): ConfidenceTier => {
  if (score >= 85) {
    return {
      label: "Strong Match",
      barColor: "bg-[#073B25]",
      badgeBg: "bg-[#073B25]",
      textColor: "text-white",
    };
  }
  if (score >= 60) {
    return {
      label: "Good Match",
      barColor: "bg-[#B7D82D]",
      badgeBg: "bg-[#B7D82D]",
      textColor: "text-[#073B25]",
    };
  }
  return {
    label: "Partial Match",
    barColor: "bg-[#D6A928]",
    badgeBg: "bg-[#D6A928]",
    textColor: "text-[#073B25]",
  };
};

export const CitationInspectorDrawer: React.FC<
  CitationInspectorDrawerProps
> = ({ citation, onClose, onOpenVault }) => {
  /**
   * Keyboard Accessibility: Escape key closes the inspector.
   * The listener is attached only while a citation is open and is fully
   * removed on unmount or state change (no dangling listeners).
   *
   * NOTE: This hook runs BEFORE the null guard below to satisfy the
   * Rules of Hooks (hooks must execute unconditionally on every render).
   */
  useEffect(() => {
    if (!citation) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [citation, onClose]);

  if (!citation) return null;

  const similarityScore = Math.round((citation.similarity_score ?? 0) * 100);
  const tier = getConfidenceTier(similarityScore);
  const chunkNumber = (citation.chunk_index ?? 0) + 1;
  const snippetText =
    citation.snippet?.trim() || "No preview text available for this chunk.";

  return (
    <div
      className="fixed inset-0 z-50 flex select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Citation source inspector"
    >
      {/* 1. Dimmed Overlay (click to dismiss) */}
      <div
        className="absolute inset-0 bg-[#052D1B]/70 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* 2. Slide-Over Panel (right-anchored, full-width on mobile) */}
      <div className="relative ml-auto h-full w-full sm:max-w-md bg-white dark:bg-[#073B25] border-l border-[#DEDCCF] dark:border-[#052D1B] shadow-2xl flex flex-col font-sans">
        {/* 2a. Drawer Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-4 py-3 border-b border-[#DEDCCF] dark:border-[#052D1B]">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928] flex-shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#777C76] dark:text-[#F1EBD9]/60">
                RAG Source Citation
              </p>
              <h3 className="text-sm font-bold text-[#073B25] dark:text-white truncate">
                {citation.filename || "Untitled Document"}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation inspector"
            className="flex-shrink-0 p-1.5 rounded-lg text-[#777C76] hover:text-[#073B25] dark:hover:text-[#FAF7ED] hover:bg-[#FAF7ED] dark:hover:bg-[#052D1B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2b. Metadata: Chunk Index, Confidence Badge & Similarity Meter */}
        <div className="flex-shrink-0 px-4 py-3 space-y-3 border-b border-[#DEDCCF] dark:border-[#052D1B]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[11px] font-semibold text-[#073B25] dark:text-[#FAF7ED]">
              <Layers className="w-3 h-3 text-[#D6A928]" />
              <span className="font-mono">Chunk #{chunkNumber}</span>
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${tier.badgeBg} ${tier.textColor}`}
            >
              {tier.label}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[#777C76] dark:text-[#F1EBD9]/60">
              <div className="flex items-center space-x-1">
                <Gauge className="w-3 h-3 text-[#B7D82D]" />
                <span>Vector Similarity (Cosine)</span>
              </div>
              <span className="font-mono text-[#073B25] dark:text-white">
                {similarityScore}%
              </span>
            </div>
            <div className="w-full h-2 bg-[#DEDCCF] dark:bg-[#052D1B] rounded-full overflow-hidden">
              <div
                className={`h-full ${tier.barColor} transition-all duration-500 ease-out`}
                style={{ width: `${similarityScore}%` }}
                role="progressbar"
                aria-valuenow={similarityScore}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Cosine similarity confidence"
              />
            </div>
          </div>
        </div>

        {/* 2c. Retrieved Passage (dedicated scroll region) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2">
          <div className="flex items-center space-x-1.5 text-[11px] font-bold text-[#073B25] dark:text-white">
            <FileSearch className="w-3.5 h-3.5 text-[#D6A928]" />
            <span>Retrieved Passage</span>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-xs text-[#252A26] dark:text-[#FAF7ED] font-mono leading-relaxed whitespace-pre-wrap">
            {snippetText}
          </div>
        </div>

        {/* 2d. Verification Footer */}
        <div className="flex-shrink-0 px-4 py-3 border-t border-[#DEDCCF] dark:border-[#052D1B] space-y-3">
          <div className="flex items-start space-x-1.5 text-[10px] text-[#777C76] dark:text-[#F1EBD9]/60 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B7D82D] flex-shrink-0 mt-0.5" />
            <span>
              This passage was retrieved from your Document Vault via cosine
              similarity search over your indexed study materials. Always verify
              key claims against the full source document.
            </span>
          </div>

          <div className="flex items-center justify-end space-x-2">
            {onOpenVault && (
              <button
                type="button"
                onClick={onOpenVault}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-xs font-semibold text-[#073B25] dark:text-[#FAF7ED] hover:bg-[#FAF7ED] hover:border-[#D6A928] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#D6A928]" />
                <span>Open Document Vault</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#073B25] hover:bg-[#052D1B] text-white text-xs font-semibold transition-colors"
            >
              Close Citation
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CitationInspectorDrawer;
