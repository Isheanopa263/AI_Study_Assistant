/**
 * src/components/DeckCard.tsx
 * ============================================================================
 * Production Study Deck Surface Card.
 * Displays card metrics, due queues, mastery tracking, and navigation CTAs.
 * Strictly adheres to solid brand palette with zero gradients.
 * ============================================================================
 */
import React from "react";
import { Link } from "react-router-dom";
import { FlashcardDeck } from "../types/flashcard";
import {
  Layers,
  Clock,
  Sparkles,
  BookOpen,
  ArrowRight,
  Trash2,
  CheckCircle2,
} from "lucide-react";

export interface DeckCardProps {
  deck: FlashcardDeck;
  onDeleteDeck?: (deckId: string) => void;
}

export const DeckCard: React.FC<DeckCardProps> = ({ deck, onDeleteDeck }) => {
  const deckId = deck.deck_id || deck.id;
  const cardCount = deck.card_count || 0;
  const dueCount = deck.due_count || 0;
  const mastery = Math.round(
    deck.mastery_percentage ||
      (cardCount > 0 ? ((cardCount - dueCount) / cardCount) * 100 : 0),
  );

  return (
    <div className="bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl p-5 shadow-sm hover:border-[#073B25] transition-all flex flex-col justify-between">
      <div>
        {/* Top Header: Subject Badge and Due Card Pill */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F1EBD9] text-[#073B25] border border-[#DEDCCF] text-xs font-bold uppercase tracking-wider">
            <BookOpen className="w-3.5 h-3.5 text-[#073B25]" />
            <span>{deck.subject || "General Study"}</span>
          </div>

          {dueCount > 0 ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D6A928] text-[#252A26] text-xs font-bold">
              <Clock className="w-3.5 h-3.5 text-[#252A26]" />
              <span>{dueCount} Due</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F1EBD9] text-[#073B25] border border-[#DEDCCF] text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#073B25]" />
              <span>Reviewed</span>
            </span>
          )}
        </div>

        {/* Deck Title & Description */}
        <h3 className="text-lg font-bold text-[#073B25] mb-1 leading-snug line-clamp-1">
          {deck.title}
        </h3>
        <p className="text-xs text-[#777C76] mb-4 line-clamp-2 leading-relaxed">
          {deck.description ||
            "No description provided for this flashcard deck."}
        </p>

        {/* Mastery Progress Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="text-[#777C76]">Mastery Rate</span>
            <span className="text-[#073B25]">{mastery}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#F1EBD9] overflow-hidden">
            <div
              className="h-full bg-[#B7D82D] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, mastery))}%` }}
            />
          </div>
        </div>

        {/* Card Metrics Counter */}
        <div className="flex items-center gap-4 text-xs font-medium text-[#777C76] py-2 border-t border-[#DEDCCF] mb-4">
          <div className="flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#073B25]" />
            <span>{cardCount} Cards</span>
          </div>
          {deck.document_ids && deck.document_ids.length > 0 && (
            <div className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#D6A928]" />
              <span>RAG Linked</span>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-2 pt-2">
        <Link
          to={`/flashcards/deck/${deckId}`}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#073B25] text-[#FAF7ED] hover:bg-[#052D1B] font-semibold text-xs transition-colors"
        >
          <span>{dueCount > 0 ? "Study Now" : "Review Deck"}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>

        {onDeleteDeck && (
          <button
            type="button"
            onClick={() => onDeleteDeck(deckId)}
            title="Delete Study Deck"
            className="p-2 rounded-xl bg-[#FAF7ED] border border-[#DEDCCF] text-[#777C76] hover:text-red-700 hover:bg-[#F1EBD9] transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
