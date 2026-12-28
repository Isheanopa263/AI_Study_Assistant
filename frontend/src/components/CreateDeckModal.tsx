/**
 * src/components/CreateDeckModal.tsx
 * ============================================================================
 * Deck Creation Dialog Modal.
 * Collects title, description, and subject taxonomy for new review decks.
 * ============================================================================
 */
import React, { useState, useEffect } from "react";
import { CreateDeckRequest } from "../types/flashcard";
import { X, Layers, BookOpen, AlertCircle, Loader2 } from "lucide-react";

export interface CreateDeckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateDeckRequest) => Promise<void>;
}

export const CreateDeckModal: React.FC<CreateDeckModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("Computer Science");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle("");
      setDescription("");
      setSubject("Computer Science");
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please provide a title for your flashcard deck.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        subject: subject.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create deck.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#052D1B]/70 backdrop-blur-xs select-none">
      <div className="bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in duration-150">
        {/* Modal Header */}
        <div className="bg-[#073B25] text-[#FAF7ED] px-6 py-4 flex items-center justify-between border-b border-[#052D1B]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928]">
              <Layers className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#FAF7ED]">
                Create New Study Deck
              </h3>
              <p className="text-xs text-[#B7D82D]">
                SuperMemo-2 Adaptive Review Queue
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#FAF7ED] hover:text-[#D6A928] hover:bg-[#052D1B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-[#FAF7ED]">
          {error && (
            <div className="p-3 bg-[#FFFFFF] border border-red-600 rounded-xl flex items-center gap-2 text-red-600 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Title Input */}
          <div>
            <label
              htmlFor="deck-title"
              className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5"
            >
              Deck Title *
            </label>
            <input
              id="deck-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating Systems: Virtual Memory & Paging"
              maxLength={100}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#DEDCCF] text-sm text-[#252A26] placeholder-[#777C76] focus:outline-hidden focus:border-[#073B25] transition-colors"
            />
          </div>

          {/* Subject Taxonomy Selection */}
          <div>
            <label
              htmlFor="deck-subject"
              className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5"
            >
              Subject Category
            </label>
            <div className="relative">
              <select
                id="deck-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#DEDCCF] text-sm text-[#252A26] focus:outline-hidden focus:border-[#073B25] transition-colors appearance-none"
              >
                <option value="Computer Science">Computer Science</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Physics & Engineering">
                  Physics & Engineering
                </option>
                <option value="Biology & Medicine">Biology & Medicine</option>
                <option value="Humanities & Law">Humanities & Law</option>
                <option value="General Study">General Study</option>
              </select>
              <BookOpen className="w-4 h-4 text-[#777C76] absolute right-3.5 top-3 pointer-events-none" />
            </div>
          </div>

          {/* Description Input */}
          <div>
            <label
              htmlFor="deck-desc"
              className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-1.5"
            >
              Deck Description (Optional)
            </label>
            <textarea
              id="deck-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe the key learning outcomes and topics for this deck..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#DEDCCF] text-sm text-[#252A26] placeholder-[#777C76] focus:outline-hidden focus:border-[#073B25] transition-colors resize-none"
            />
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#DEDCCF]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#F1EBD9] text-[#073B25] hover:bg-[#DEDCCF] font-semibold text-xs transition-colors border border-[#DEDCCF]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !title.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#073B25] text-[#FAF7ED] hover:bg-[#052D1B] disabled:opacity-50 font-semibold text-xs transition-colors shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating Deck...</span>
                </>
              ) : (
                <span>Create Study Deck</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
