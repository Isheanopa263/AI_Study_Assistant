// frontend/src/components/DeckCard.tsx

import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Layers,
  Play,
  Sparkles,
  Trash2,
  BookOpen,
  Calendar,
  Award,
  Eye,
} from "lucide-react";
import { FlashcardDeck } from "../types/flashcard";

interface DeckCardProps {
  deck: FlashcardDeck;
  onDelete?: (deckId: string) => void;
  onDeleteDeck?: (deckId: string) => void;
  onGenerateAI?: (deckId: string) => void;
}

export const DeckCard: React.FC<DeckCardProps> = ({
  deck,
  onDelete,
  onDeleteDeck,
  onGenerateAI,
}) => {
  const navigate = useNavigate();
  const deckId = deck.deck_id || deck.id || "";

  const handleStudy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (deckId) {
      navigate(`/flashcards/${deckId}/study`);
    }
  };

  const handleInspect = () => {
    if (deckId) {
      navigate(`/flashcards/deck/${deckId}`);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(deckId);
    } else if (onDeleteDeck) {
      onDeleteDeck(deckId);
    }
  };

  const handleGenerate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onGenerateAI) {
      onGenerateAI(deckId);
    }
  };

  const totalCards = deck.card_count ?? deck.total_cards ?? 0;
  const dueCards = deck.due_count ?? 0;
  const masteryPercentage = Math.round(
    deck.mastery_percentage ?? deck.target_mastery ?? 0,
  );
  const subjectName = deck.subject || (deck.tags && deck.tags[0]) || "General";

  return (
    <div
      onClick={handleInspect}
      className="bg-[#FFFFFF] border-2 border-[#073B25] rounded-3xl p-6 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div className="space-y-4">
        {/* Header Tags & Delete Action */}
        <div className="flex items-start justify-between">
          <div className="flex flex-wrap gap-1.5 max-w-[80%]">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FAF7ED] text-[#073B25] border border-[#DEDCCF]">
              {subjectName}
            </span>
            {deck.tags &&
              deck.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#FAF7ED] text-[#777C76] border border-[#DEDCCF]"
                >
                  #{tag}
                </span>
              ))}
          </div>

          <button
            type="button"
            onClick={handleDelete}
            className="p-1.5 text-[#777C76] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Delete Deck"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold text-[#073B25] group-hover:text-[#052D1B] transition-colors leading-snug">
            {deck.title}
          </h3>
          <p className="text-xs text-[#777C76] line-clamp-2 leading-relaxed">
            {deck.description || "No description provided."}
          </p>
        </div>

        {/* Core Metric Counters */}
        <div className="grid grid-cols-3 gap-2 py-3 px-3.5 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
          <div>
            <div className="text-base font-black text-[#073B25]">
              {totalCards}
            </div>
            <div className="text-[9px] font-bold text-[#777C76] uppercase">
              Total Cards
            </div>
          </div>
          <div>
            <div className="text-base font-black text-[#D6A928]">
              {dueCards}
            </div>
            <div className="text-[9px] font-bold text-[#777C76] uppercase">
              Due Now
            </div>
          </div>
          <div>
            <div className="text-base font-black text-[#073B25]">
              {masteryPercentage}%
            </div>
            <div className="text-[9px] font-bold text-[#777C76] uppercase">
              Mastery
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="pt-5 mt-4 border-t border-[#DEDCCF] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleGenerate}
          className="flex items-center space-x-1.5 px-3 py-2 bg-[#FAF7ED] border border-[#DEDCCF] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#F1EBD9] transition-colors"
          title="Generate Flashcards with AI"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D6A928]" />
          <span>AI Add</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleInspect();
            }}
            className="flex items-center space-x-1 px-3 py-2 bg-[#FFFFFF] border-2 border-[#DEDCCF] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#FAF7ED] transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-[#777C76]" />
            <span>Inspect</span>
          </button>

          <button
            type="button"
            onClick={handleStudy}
            className="flex items-center space-x-1.5 px-4 py-2 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl hover:bg-[#052D1B] transition-colors shadow-sm"
          >
            <Play className="w-3.5 h-3.5 text-[#B7D82D]" />
            <span>Study {dueCards > 0 ? `(${dueCards})` : ""}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
