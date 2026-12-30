/**
 * src/components/FlashcardStudySurface.tsx
 * ============================================================================
 * Accessible 3D CSS Card Flip Surface.
 * Features hardware-accelerated 60fps rotation, progressive hint disclosure,
 * and high-contrast solid brand typography. Zero gradients.
 * ============================================================================
 */

import React, { useState } from "react";
import { HelpCircle, Lightbulb, RotateCw, CheckCircle2 } from "lucide-react";
import { FlashcardItem } from "../types/flashcard";

interface FlashcardStudySurfaceProps {
  card: FlashcardItem;
  isFlipped: boolean;
  onFlip: () => void;
}

export const FlashcardStudySurface: React.FC<FlashcardStudySurfaceProps> = ({
  card,
  isFlipped,
  onFlip,
}) => {
  const [hintsRevealed, setHintsRevealed] = useState<number>(0);
  const hints = card.hints || [];

  const handleRevealHint = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hintsRevealed < hints.length) {
      setHintsRevealed((prev) => prev + 1);
    }
  };

  return (
    <div
      className="w-full max-w-2xl mx-auto h-[380px] sm:h-[420px] select-none cursor-pointer"
      style={{ perspective: "1000px" }}
      onClick={onFlip}
      role="button"
      tabIndex={0}
      aria-label={
        isFlipped
          ? "Flashcard back: Click or press Space to flip"
          : "Flashcard front: Click or press Space to flip"
      }
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onFlip();
        }
      }}
    >
      {/* 3D Rotating Wrapper */}
      <div
        className="relative w-full h-full transition-transform duration-400 ease-out"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* ============================================================== */}
        {/* FRONT FACE (Prompt / Question) */}
        {/* ============================================================== */}
        <div
          className="absolute inset-0 w-full h-full bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-sm hover:border-[#073B25] transition-colors"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
          }}
        >
          {/* Header Badge & Action */}
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#F1EBD9] text-[#073B25] text-xs font-bold uppercase tracking-wider border border-[#DEDCCF]">
              <HelpCircle className="w-3.5 h-3.5 text-[#073B25]" />
              Question
            </span>

            <span className="text-xs text-[#777C76] flex items-center gap-1">
              <RotateCw className="w-3 h-3" />
              Click or Space to flip
            </span>
          </div>

          {/* Question Text */}
          <div className="my-auto py-4 text-center overflow-y-auto max-h-[220px]">
            <p className="text-lg sm:text-xl font-bold text-[#073B25] leading-relaxed">
              {card.front}
            </p>
          </div>

          {/* Progressive Hints Section */}
          <div className="pt-3 border-t border-[#DEDCCF]">
            {hints.length > 0 ? (
              <div className="space-y-2">
                {hintsRevealed === 0 ? (
                  <button
                    type="button"
                    onClick={handleRevealHint}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6A928] hover:text-[#252A26] bg-[#FAF7ED] px-3 py-1.5 rounded-lg border border-[#DEDCCF] transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Need a hint? ({hints.length} available)</span>
                  </button>
                ) : (
                  <div className="space-y-1.5 text-left">
                    {hints.slice(0, hintsRevealed).map((hint, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 bg-[#FAF7ED] border border-[#D6A928]/40 rounded-lg text-xs text-[#252A26] flex items-start gap-2"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-[#D6A928] flex-shrink-0 mt-0.5" />
                        <span>{hint}</span>
                      </div>
                    ))}
                    {hintsRevealed < hints.length && (
                      <button
                        type="button"
                        onClick={handleRevealHint}
                        className="text-[11px] font-semibold text-[#D6A928] hover:underline block pt-1"
                      >
                        Reveal next hint ({hintsRevealed}/{hints.length})
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[#777C76] text-center">
                Think through your answer before revealing the back.
              </p>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* BACK FACE (Answer / Explanation) */}
        {/* ============================================================== */}
        <div
          className="absolute inset-0 w-full h-full bg-[#FAF7ED] border-2 border-[#073B25] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-sm"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          {/* Header Badge */}
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#073B25] text-[#FAF7ED] text-xs font-bold uppercase tracking-wider">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#B7D82D]" />
              Answer &amp; Explanation
            </span>

            <span className="text-xs text-[#073B25] font-semibold">
              Select your recall grade below
            </span>
          </div>

          {/* Answer Text */}
          <div className="my-auto py-4 text-center overflow-y-auto max-h-[260px]">
            <p className="text-base sm:text-lg font-medium text-[#252A26] leading-relaxed whitespace-pre-wrap">
              {card.back}
            </p>
          </div>

          {/* Footer Note */}
          <div className="pt-2 border-t border-[#DEDCCF] text-center">
            <p className="text-xs text-[#777C76]">
              Grade honestly to optimize your SuperMemo-2 interval schedule.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FlashcardStudySurface;
