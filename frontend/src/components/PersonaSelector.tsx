/**
 * src/components/PersonaSelector.tsx
 * ============================================================================
 * AI Tutor Persona Strategy Selector Dock.
 * Controls pedagogical strategies strictly mapped to backend PersonaType:
 * (study_buddy, socratic, exam_cram, feynman, strict_examiner).
 * Adheres strictly to solid design tokens and Lucide React vector iconography.
 * ============================================================================
 */

import React, { useState, useRef, useEffect } from "react";
import {
  Users,
  HelpCircle,
  Target,
  Lightbulb,
  GraduationCap,
  Check,
  ChevronDown,
  Info,
  X,
} from "lucide-react";
import { PersonaLevel } from "../types/api";

export type PersonaId = PersonaLevel;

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
  study_buddy: {
    id: "study_buddy",
    name: "Peer Study Buddy",
    tagline: "Casual, Collaborative & Motivated",
    description:
      "Studies alongside you like a motivated classmate in the library with warm, encouraging dialogue.",
    cognitiveGoal:
      "Casual study sessions, motivation, and staying accountable.",
    icon: Users,
    accentColor: "text-[#B7D82D]",
    badgeBg: "bg-[#073B25]",
  },
  socratic: {
    id: "socratic",
    name: "Socratic Tutor",
    tagline: "Guided Inquiry & Critical Questions",
    description:
      "Guides you to discover answers through probing questions without solving problems for you.",
    cognitiveGoal:
      "Deep conceptual mastery and building problem-solving intuition.",
    icon: HelpCircle,
    accentColor: "text-[#D6A928]",
    badgeBg: "bg-[#073B25]",
  },
  exam_cram: {
    id: "exam_cram",
    name: "Exam Cram Coach",
    tagline: "High-Yield Facts & Quick Mnemonics",
    description:
      "Delivers condensed high-yield facts, mnemonics, bulleted summaries, and common exam pitfalls.",
    cognitiveGoal:
      "Last-minute revisions and memorizing high-frequency exam topics.",
    icon: Target,
    accentColor: "text-[#D6A928]",
    badgeBg: "bg-[#052D1B]",
  },
  feynman: {
    id: "feynman",
    name: "Feynman Explainer",
    tagline: "Plain-English Analogies & Real-World Metaphors",
    description:
      "Explains complex concepts using intuitive real-world analogies suitable for a 10-year-old.",
    cognitiveGoal:
      "Breaking down intimidating, abstract theories into intuitive models.",
    icon: Lightbulb,
    accentColor: "text-[#B7D82D]",
    badgeBg: "bg-[#073B25]",
  },
  strict_examiner: {
    id: "strict_examiner",
    name: "Strict Examiner",
    tagline: "Formal Rigor & Critical Precision",
    description:
      "Evaluates your knowledge rigorously like a university professor grading an exam.",
    cognitiveGoal: "Mock exams and verifying rigorous academic mastery.",
    icon: GraduationCap,
    accentColor: "text-[#FAF7ED]",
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
    PERSONA_REGISTRY[activePersonaId] || PERSONA_REGISTRY.study_buddy;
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
            ? "opacity-50 cursor-not-allowed bg-white border-[#DEDCCF] text-[#777C76]"
            : isOpen
              ? "bg-[#073B25] border-[#D6A928] text-white shadow-xs"
              : "bg-white border-[#DEDCCF] text-[#073B25] hover:border-[#D6A928] hover:bg-[#FAF7ED]"
        }`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <ActiveIcon className={`w-3.5 h-3.5 ${activePersona.accentColor}`} />
        <span className="truncate max-w-[120px] sm:max-w-none">
          {activePersona.name}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-[#777C76] transition-transform ${
            isOpen ? "rotate-180 text-[#D6A928]" : ""
          }`}
        />
      </button>

      {/* 2. Strategy Selector Dropdown Popover */}
      {isOpen && (
        <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-[320px] sm:w-[380px] bg-white border border-[#DEDCCF] rounded-2xl shadow-xl z-50 p-3 space-y-2 select-none">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[#DEDCCF] px-1">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-[#073B25]">
              <Info className="w-3.5 h-3.5 text-[#D6A928]" />
              <span>Select AI Tutor Strategy</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#777C76] hover:text-[#073B25] p-1 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Persona Card Grid */}
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-0.5">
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
                      ? "bg-[#FAF7ED] border-[#D6A928] shadow-xs"
                      : "bg-white border-[#DEDCCF] hover:border-[#B7D82D] hover:bg-[#FAF7ED]/50"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      isSelected
                        ? "bg-[#073B25] border border-[#D6A928]/50 text-[#D6A928]"
                        : "bg-[#FAF7ED] border border-[#DEDCCF] text-[#073B25]"
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4
                        className={`text-xs font-bold truncate ${
                          isSelected ? "text-[#073B25]" : "text-[#252A26]"
                        }`}
                      >
                        {persona.name}
                      </h4>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#073B25]" />
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-[#777C76] line-clamp-1 mt-0.5">
                      {persona.tagline}
                    </p>
                    <p className="text-[10px] text-[#777C76] mt-1 line-clamp-2 leading-tight">
                      {persona.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer Note */}
          <div className="pt-2 border-t border-[#DEDCCF] px-1">
            <p className="text-[10px] text-[#777C76] italic leading-snug">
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
