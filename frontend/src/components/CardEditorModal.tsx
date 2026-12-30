// frontend/src/components/CardEditorModal.tsx

import React, { useState, useEffect } from "react";
import {
  X,
  CreditCard,
  HelpCircle,
  Tag,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Eye,
  Edit3,
} from "lucide-react";
import {
  Flashcard,
  CreateCardPayload,
  UpdateCardPayload,
} from "../types/flashcard";

interface CardEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateCardPayload | UpdateCardPayload) => Promise<void>;
  initialCard?: Flashcard | null;
  deckTitle?: string;
}

export const CardEditorModal: React.FC<CardEditorModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialCard,
  deckTitle,
}) => {
  const isEditing = Boolean(initialCard);

  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialCard) {
      setFront(initialCard.front || "");
      setBack(initialCard.back || "");
      setHint(initialCard.hint || "");
      setTags(initialCard.tags || []);
    } else {
      setFront("");
      setBack("");
      setHint("");
      setTags([]);
    }
    setTagInput("");
    setErrorMessage(null);
    setActiveTab("edit");
  }, [initialCard, isOpen]);

  if (!isOpen) return null;

  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, "");
    if (cleaned && !tags.includes(cleaned)) {
      setTags([...tags, cleaned]);
    }
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleKeyDownTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim()) {
      setErrorMessage("Front prompt is required.");
      return;
    }
    if (!back.trim()) {
      setErrorMessage("Back answer is required.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const payload = {
        front: front.trim(),
        back: back.trim(),
        hint: hint.trim() ? hint.trim() : undefined,
        tags: tags,
      };

      await onSubmit(payload);
      onClose();
    } catch (err: any) {
      setErrorMessage(
        err?.response?.data?.detail ||
          err?.message ||
          "Failed to save flashcard.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252A26]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#FAF7ED] border-2 border-[#073B25] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b-2 border-[#DEDCCF] bg-[#FFFFFF] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7ED] border-2 border-[#073B25] flex items-center justify-center text-[#073B25]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#073B25]">
                {isEditing ? "Edit Flashcard" : "Create New Flashcard"}
              </h2>
              <p className="text-xs text-[#777C76]">
                {deckTitle
                  ? `Adding to ${deckTitle}`
                  : "Follow the minimum information principle."}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#777C76] hover:text-[#073B25] hover:bg-[#FAF7ED] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="px-6 pt-4 bg-[#FAF7ED] flex items-center justify-between border-b border-[#DEDCCF]">
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab("edit")}
              className={`flex items-center space-x-1.5 px-4 py-2 font-bold text-xs rounded-t-lg transition-colors border-t-2 border-x-2 ${
                activeTab === "edit"
                  ? "bg-[#FFFFFF] text-[#073B25] border-[#DEDCCF] border-b-transparent -mb-px"
                  : "bg-transparent text-[#777C76] border-transparent hover:text-[#073B25]"
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`flex items-center space-x-1.5 px-4 py-2 font-bold text-xs rounded-t-lg transition-colors border-t-2 border-x-2 ${
                activeTab === "preview"
                  ? "bg-[#FFFFFF] text-[#073B25] border-[#DEDCCF] border-b-transparent -mb-px"
                  : "bg-transparent text-[#777C76] border-transparent hover:text-[#073B25]"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Card</span>
            </button>
          </div>

          <div className="flex items-center space-x-1 text-xs text-[#073B25] font-semibold bg-[#B7D82D]/20 px-2.5 py-1 rounded-md mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#073B25]" />
            <span>Active Recall Standard</span>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-[#FAF7ED]">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-300 text-red-800 text-xs font-semibold flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === "edit" ? (
            <form
              id="card-editor-form"
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {/* Front Prompt */}
              <div>
                <label className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5">
                  Front (Prompt / Question){" "}
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="e.g. What is the time complexity of binary search on a sorted array?"
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-xl text-sm text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] transition-colors resize-none"
                  required
                />
              </div>

              {/* Back Answer */}
              <div>
                <label className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5">
                  Back (Target Recall / Answer){" "}
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="e.g. O(log n) because the search space is halved at each comparison step."
                  rows={4}
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-xl text-sm text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] transition-colors resize-none"
                  required
                />
              </div>

              {/* Hint (Optional) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-[#073B25] uppercase tracking-wider flex items-center space-x-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-[#D6A928]" />
                    <span>Optional Hint (Progressive Clue)</span>
                  </label>
                  <span className="text-[10px] text-[#777C76]">
                    Revealed on demand during study
                  </span>
                </div>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="e.g. Think about dividing search space by 2..."
                  className="w-full px-3.5 py-2 bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-xl text-sm text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] transition-colors"
                />
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5">
                  Tags & Metadata
                </label>
                <div className="flex items-center space-x-2 mb-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-[#777C76] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleKeyDownTag}
                      placeholder="Type tag and press Enter (e.g. algorithms, chapter-3)"
                      className="w-full pl-9 pr-3.5 py-2 bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-xl text-xs text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="px-3.5 py-2 bg-[#F1EBD9] border-2 border-[#DEDCCF] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#DEDCCF] transition-colors"
                  >
                    Add Tag
                  </button>
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2 bg-[#FFFFFF] border border-[#DEDCCF] rounded-xl">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 bg-[#FAF7ED] border border-[#DEDCCF] text-[#073B25] rounded-lg text-xs font-semibold"
                      >
                        <span>#{t}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          className="text-[#777C76] hover:text-red-600 transition-colors ml-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </form>
          ) : (
            /* Live Flashcard Preview */
            <div className="space-y-4">
              <div className="p-4 bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl shadow-sm space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#777C76] uppercase tracking-wider pb-2 border-b border-[#DEDCCF]">
                  <span>Front Side</span>
                  <span className="text-[#073B25] bg-[#FAF7ED] px-2 py-0.5 rounded border border-[#DEDCCF]">
                    Question
                  </span>
                </div>
                <p className="text-base font-bold text-[#073B25] whitespace-pre-wrap leading-relaxed">
                  {front || (
                    <span className="text-[#777C76] italic font-normal">
                      Empty front prompt...
                    </span>
                  )}
                </p>

                {hint && (
                  <div className="mt-3 p-2.5 bg-[#FAF7ED] border border-[#D6A928] rounded-xl text-xs text-[#073B25] flex items-center space-x-2">
                    <HelpCircle className="w-4 h-4 text-[#D6A928] shrink-0" />
                    <span>
                      <strong>Hint:</strong> {hint}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#FAF7ED] border-2 border-[#073B25] rounded-2xl shadow-sm space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#073B25] uppercase tracking-wider pb-2 border-b border-[#073B25]/20">
                  <span>Back Side</span>
                  <span className="text-[#073B25] bg-[#B7D82D]/30 px-2 py-0.5 rounded border border-[#073B25]">
                    Answer
                  </span>
                </div>
                <p className="text-sm font-medium text-[#252A26] whitespace-pre-wrap leading-relaxed">
                  {back || (
                    <span className="text-[#777C76] italic">
                      Empty back answer...
                    </span>
                  )}
                </p>

                {tags.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1.5 border-t border-[#073B25]/10">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 bg-[#FFFFFF] border border-[#073B25]/30 text-[#073B25] rounded text-[11px] font-semibold"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FFFFFF] border-t-2 border-[#DEDCCF] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 border-2 border-[#DEDCCF] text-[#252A26] font-bold text-xs rounded-xl hover:bg-[#FAF7ED] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="card-editor-form"
            disabled={isSubmitting}
            className="flex items-center space-x-2 px-6 py-2.5 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl hover:bg-[#052D1B] disabled:opacity-50 transition-colors shadow-md"
          >
            <CheckCircle2 className="w-4 h-4 text-[#B7D82D]" />
            <span>
              {isSubmitting
                ? "Saving Card..."
                : isEditing
                  ? "Save Changes"
                  : "Create Card"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
