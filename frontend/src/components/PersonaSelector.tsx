/**
 * src/components/PersonaSelector.tsx
 * ============================================================================
 * AI Tutor Persona Strategy Selector Dock.
 * Controls pedagogical strategies (Socratic, Feynman, Rigorous, Exam Coach).
 * Adheres strictly to solid design tokens and Lucide React vector iconography.
 * ============================================================================
 */

import React, { useState, useRef, useEffect } from "react";
import {
  HelpCircle,
  Lightbulb,
  GraduationCap,
  Target,
  Check,
  ChevronDown,
  Info,
  X,
} from "lucide-react";

export type PersonaId = "socratic" | "feynman" | "rigorous" | "exam_coach";

export interface PersonaMetadata {
  id: PersonaId;
  name: string;
  tagline: string;
  description: string;
  cognitiveGoal: string;
  icon: React.ElementType;
  accentColor: string;
  badgeBg: string;
}

export const PERSONA_REGISTRY: Record<PersonaId, PersonaMetadata> = {
  socratic: {
    id: "socratic",
    name: "Socratic Tutor",
    tagline: "Guided Inquiry & Critical Questions",
    description:
      "Guides you toward discovering answers independently by asking targeted questions and exposing core misconceptions.",
    cognitiveGoal: "Active recall, metacognition, and deductive reasoning.",
    icon: HelpCircle,
    accentColor: "text-[#D6A928]",
    badgeBg: "bg-[#073B25]",
  },
  feynman: {
    id: "feynman",
    name: "Feynman Technique",
    tagline: "Plain-English Analogies & Simplification",
    description:
      "Deconstructs complex, jargon-heavy topics into intuitive, real-world analogies suitable for beginners.",
    cognitiveGoal: "Conceptual comprehension and identifying knowledge gaps.",
    icon: Lightbulb,
    accentColor: "text-[#B7D82D]",
    badgeBg: "bg-[#073B25]",
  },
  rigorous: {
    id: "rigorous",
    name: "Rigorous Academic",
    tagline: "Formal Proofs & Technical Precision",
    description:
      "Enforces university-level standards with formal definitions, mathematical notation, and edge-case validation.",
    cognitiveGoal: "Academic rigor, formal proofs, and technical precision.",
    icon: GraduationCap,
    accentColor: "text-[#FAF7ED]",
    badgeBg: "bg-[#052D1B]",
  },
  exam_coach: {
    id: "exam_coach",
    name: "Exam Prep Coach",
    tagline: "High-Yield Concepts & Rapid Fire Drills",
    description:
      "Focuses strictly on high-yield test questions, tricky edge cases, and exam-taking strategies under time pressure.",
    cognitiveGoal: "Exam readiness, rapid application, and trap avoidance.",
    icon: Target,
    accentColor: "text-[#D6A928]",
    badgeBg: "bg-[#052D1B]",
  },
};

interface PersonaSelectorProps {
  activePersonaId: PersonaId;
  onSelectPersona: (personaId: PersonaId) => void;
  disabled?: boolean;
}

export const PersonaSelector: React.FC<PersonaSelectorProps> = ({
  activePersonaId,
  onSelectPersona,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activePersona =
    PERSONA_REGISTRY[activePersonaId] || PERSONA_REGISTRY.socratic;
  const ActiveIcon = activePersona.icon;

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  const handleSelect = (id: PersonaId) => {
    onSelectPersona(id);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* 1. Trigger Pill Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl border transition-all text-xs font-semibold select-none ${
          disabled
            ? "opacity-50 cursor-not-allowed bg-white dark:bg-[#073B25] border-[#DEDCCF] dark:border-[#052D1B] text-[#777C76]"
            : isOpen
              ? "bg-[#073B25] border-[#D6A928] text-white shadow-xs"
              : "bg-white dark:bg-[#073B25] border-[#DEDCCF] dark:border-[#052D1B] text-[#073B25] dark:text-[#FAF7ED] hover:border-[#D6A928] hover:bg-[#FAF7ED] dark:hover:bg-[#052D1B]"
        }`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <ActiveIcon className={`w-3.5 h-3.5 ${activePersona.accentColor}`} />
        <span className="truncate max-w-[120px] sm:max-w-none">
          {activePersona.name}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-[#777C76] dark:text-[#FAF7ED]/70 transition-transform ${
            isOpen ? "rotate-180 text-[#D6A928]" : ""
          }`}
        />
      </button>

      {/* 2. Strategy Selector Dropdown Popover */}
      {isOpen && (
        <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-[320px] sm:w-[380px] bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl shadow-xl z-50 p-3 space-y-2 select-none">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[#DEDCCF] dark:border-[#052D1B] px-1">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-[#073B25] dark:text-white">
              <Info className="w-3.5 h-3.5 text-[#D6A928]" />
              <span>Select AI Tutor Strategy</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#777C76] hover:text-[#073B25] dark:hover:text-white p-1 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Persona Card Grid */}
          <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-0.5">
            {(Object.keys(PERSONA_REGISTRY) as PersonaId[]).map((key) => {
              const persona = PERSONA_REGISTRY[key];
              const IconComponent = persona.icon;
              const isSelected = activePersonaId === persona.id;

              return (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => handleSelect(persona.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start space-x-3 ${
                    isSelected
                      ? "bg-[#FAF7ED] dark:bg-[#052D1B] border-[#D6A928] shadow-xs"
                      : "bg-white dark:bg-[#073B25] border-[#DEDCCF] dark:border-[#052D1B] hover:border-[#B7D82D] hover:bg-[#FAF7ED]/50 dark:hover:bg-[#052D1B]/50"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isSelected
                        ? "bg-[#073B25] border border-[#D6A928]/50 text-[#D6A928]"
                        : "bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/20 text-[#073B25] dark:text-[#FAF7ED]"
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4
                        className={`text-xs font-bold truncate ${
                          isSelected
                            ? "text-[#073B25] dark:text-[#D6A928]"
                            : "text-[#252A26] dark:text-white"
                        }`}
                      >
                        {persona.name}
                      </h4>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#073B25] dark:text-[#B7D82D]" />
                      )}
                    </div>

                    <p className="text-[11px] font-medium text-[#777C76] dark:text-[#F1EBD9]/70 line-clamp-1 mt-0.5">
                      {persona.tagline}
                    </p>

                    <p className="text-[10px] text-[#777C76] dark:text-[#F1EBD9]/60 mt-1 line-clamp-2 leading-tight">
                      {persona.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer Note */}
          <div className="pt-2 border-t border-[#DEDCCF] dark:border-[#052D1B] px-1">
            <p className="text-[10px] text-[#777C76] dark:text-[#F1EBD9]/60 italic leading-snug">
              Strategies adjust the tutor&apos;s guidance style while keeping
              answers grounded in your study notes.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PersonaSelector;
