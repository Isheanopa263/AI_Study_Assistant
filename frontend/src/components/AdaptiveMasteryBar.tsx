/**
 * src/components/AdaptiveMasteryBar.tsx
 * ============================================================================
 * Live Adaptive Mastery & Comprehension Progress Component.
 * Visualizes comprehension telemetry and Bloom's Taxonomy developmental stages.
 * Adheres strictly to solid design tokens and zero-gradient aesthetics.
 * ============================================================================
 */

import React from "react";
import { Award, Zap, TrendingUp } from "lucide-react";

export interface MasteryStage {
  name: string;
  bloomStage: string;
  minScore: number;
  maxScore: number;
  badgeBg: string;
  textColor: string;
  barColor: string;
}

export const MASTERY_STAGES: MasteryStage[] = [
  {
    name: "Novice",
    bloomStage: "Remembering & Recall",
    minScore: 0,
    maxScore: 24,
    badgeBg: "bg-[#DEDCCF]",
    textColor: "text-[#252A26]",
    barColor: "bg-[#777C76]",
  },
  {
    name: "Developing",
    bloomStage: "Understanding & Concept Mapping",
    minScore: 25,
    maxScore: 59,
    badgeBg: "bg-[#D6A928]",
    textColor: "text-[#073B25]",
    barColor: "bg-[#D6A928]",
  },
  {
    name: "Competent",
    bloomStage: "Applying & Analysis",
    minScore: 60,
    maxScore: 84,
    badgeBg: "bg-[#B7D82D]",
    textColor: "text-[#073B25]",
    barColor: "bg-[#B7D82D]",
  },
  {
    name: "Mastery",
    bloomStage: "Evaluation & Synthesis",
    minScore: 85,
    maxScore: 100,
    badgeBg: "bg-[#073B25]",
    textColor: "text-white",
    barColor: "bg-[#073B25]",
  },
];

export const getMasteryStage = (score: number): MasteryStage => {
  const normalizedScore = Math.max(0, Math.min(100, score));
  return (
    MASTERY_STAGES.find(
      (stage) =>
        normalizedScore >= stage.minScore && normalizedScore <= stage.maxScore,
    ) || MASTERY_STAGES[0]
  );
};

interface AdaptiveMasteryBarProps {
  score: number; // 0 to 100
  topic?: string;
  compact?: boolean;
}

export const AdaptiveMasteryBar: React.FC<AdaptiveMasteryBarProps> = ({
  score,
  topic = "Current Topic",
  compact = false,
}) => {
  const normalizedScore = Math.round(Math.max(0, Math.min(100, score)));
  const stage = getMasteryStage(normalizedScore);

  if (compact) {
    return (
      <div className="flex items-center space-x-2 select-none">
        <div className="w-16 sm:w-24 h-2 bg-[#DEDCCF] dark:bg-[#052D1B] rounded-full overflow-hidden">
          <div
            className={`h-full ${stage.barColor} transition-all duration-300`}
            style={{ width: `${normalizedScore}%` }}
          />
        </div>
        <span className="text-[11px] font-bold text-[#073B25] dark:text-white font-mono">
          {normalizedScore}%
        </span>
      </div>
    );
  }

  return (
    <div className="p-3 bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-xl shadow-xs space-y-2 select-none font-sans">
      {/* 1. Header: Topic Name, Numerical Percentage, & Stage Badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 truncate">
          <Award className="w-4 h-4 text-[#D6A928] flex-shrink-0" />
          <span className="text-xs font-bold text-[#073B25] dark:text-white truncate">
            {topic}
          </span>
        </div>

        <div className="flex items-center space-x-2 flex-shrink-0">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${stage.badgeBg} ${stage.textColor}`}
          >
            {stage.name}
          </span>
          <span className="text-xs font-bold text-[#073B25] dark:text-white font-mono">
            {normalizedScore}%
          </span>
        </div>
      </div>

      {/* 2. Solid Color Progress Bar */}
      <div className="relative w-full h-2.5 bg-[#DEDCCF] dark:bg-[#052D1B] rounded-full overflow-hidden">
        <div
          className={`h-full ${stage.barColor} transition-all duration-500 ease-out`}
          style={{ width: `${normalizedScore}%` }}
          role="progressbar"
          aria-valuenow={normalizedScore}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>

      {/* 3. Subtext: Bloom's Taxonomy Cognitive Milestone */}
      <div className="flex items-center justify-between text-[10px] text-[#777C76] dark:text-[#F1EBD9]/60">
        <div className="flex items-center space-x-1">
          <Zap className="w-3 h-3 text-[#D6A928]" />
          <span>Bloom Stage: {stage.bloomStage}</span>
        </div>
        <div className="flex items-center space-x-1">
          <TrendingUp className="w-3 h-3 text-[#B7D82D]" />
          <span>Goal: 85%+</span>
        </div>
      </div>
    </div>
  );
};

export default AdaptiveMasteryBar;
