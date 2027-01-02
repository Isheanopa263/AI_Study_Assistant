/**
 * src/components/AIGeneratorModal.tsx
 * ============================================================================
 * AI Flashcard Generation Modal with Option 1 Topic & Text Support.
 * Allows both authenticated users (via Document Vault) and unauthenticated
 * guests (via Topic & Study Notes) to distill high-yield SuperMemo-2 cards.
 * Adheres strictly to the solid brand design rules with ZERO gradients.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  FileText,
  CheckSquare,
  Square,
  Sliders,
  Loader2,
  X,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  CheckCircle2,
  Layers,
  Lightbulb,
  Check,
  BookOpen,
} from "lucide-react";
import { FlashcardDeck, FlashcardItem } from "../types/flashcard";
import { generateAIFlashcards } from "../api/flashcardsApi";
import { documentsApi } from "../api/services";
import { DocumentItem, DocumentChunk } from "../types/api";

export interface AIGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks?: FlashcardDeck[];
  preselectedDeckId?: string | null;
  onSuccess?: (newCardsCount: number, deckId: string) => void;
  onGenerationComplete?: () => void | Promise<void>;
}

type SourceMode = "topic" | "document";
type Step = "source" | "chunks" | "generating" | "preview";

export const AIGeneratorModal: React.FC<AIGeneratorModalProps> = ({
  isOpen,
  onClose,
  decks = [],
  preselectedDeckId,
  onSuccess,
  onGenerationComplete,
}) => {
  // Navigation & Step State
  const [sourceMode, setSourceMode] = useState<SourceMode>("topic");
  const [currentStep, setCurrentStep] = useState<Step>("source");
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");

  // Option 1 State: Topic / Notes (Guest-friendly)
  const [focusTopic, setFocusTopic] = useState<string>("");
  const [sourceNotes, setSourceNotes] = useState<string>("");

  // Document Vault State (Authenticated)
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(false);
  const [docsAuthError, setDocsAuthError] = useState<boolean>(false);

  // Chunk State
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [selectedChunkIndices, setSelectedChunkIndices] = useState<number[]>(
    [],
  );
  const [isLoadingChunks, setIsLoadingChunks] = useState<boolean>(false);

  // Configuration Parameters
  const [cardCount, setCardCount] = useState<number>(5);

  // Generation Results
  const [generatedCards, setGeneratedCards] = useState<FlashcardItem[]>([]);

  // Initialize selected deck and load documents when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep("source");
      setError(null);
      setGeneratedCards([]);
      setFocusTopic("");
      setSourceNotes("");
      setDocsAuthError(false);

      const defaultDeckId =
        decks.length > 0 ? decks[0].deck_id || decks[0].id || "" : "";
      setSelectedDeckId(preselectedDeckId || defaultDeckId || "");

      // Probe document vault in background
      loadDocuments();
    }
  }, [isOpen, preselectedDeckId, decks]);

  const loadDocuments = async () => {
    setIsLoadingDocs(true);
    setDocsAuthError(false);
    try {
      const res = await documentsApi.list(0, 100);
      const docs = res.documents || [];
      setDocuments(docs);
      if (docs.length > 0 && !selectedDocId) {
        setSelectedDocId(docs[0].id);
      }
    } catch {
      // Non-fatal: user is likely unauthenticated in Guest Study Mode
      setDocsAuthError(true);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  const handleSelectDocument = async (docId: string) => {
    setSelectedDocId(docId);
    setIsLoadingChunks(true);
    setError(null);
    try {
      const detail = await documentsApi.getById(docId);
      const fetchedChunks = detail.chunks || [];
      setChunks(fetchedChunks);
      setSelectedChunkIndices(fetchedChunks.map((_, idx) => idx));
      setCurrentStep("chunks");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load document chunks.";
      setError(msg);
    } finally {
      setIsLoadingChunks(false);
    }
  };

  const toggleChunk = (index: number) => {
    setSelectedChunkIndices((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index].sort((a, b) => a - b),
    );
  };

  const selectAllChunks = () => {
    setSelectedChunkIndices(chunks.map((_, idx) => idx));
  };

  const clearAllChunks = () => {
    setSelectedChunkIndices([]);
  };

  const handleGenerate = async () => {
    if (!selectedDeckId) {
      setError("Please select or create a target flashcard deck first.");
      return;
    }

    if (sourceMode === "topic" && !focusTopic.trim() && !sourceNotes.trim()) {
      setError(
        "Please enter a study topic or paste notes to generate flashcards.",
      );
      return;
    }

    if (sourceMode === "document") {
      if (!selectedDocId) {
        setError("Please select a source document from your vault.");
        return;
      }
      if (selectedChunkIndices.length === 0) {
        setError("Please select at least one document chunk.");
        return;
      }
    }

    setCurrentStep("generating");
    setError(null);

    try {
      const payload =
        sourceMode === "document"
          ? {
              document_id: selectedDocId,
              chunk_indices:
                selectedChunkIndices.length === chunks.length
                  ? undefined
                  : selectedChunkIndices,
              count: cardCount,
              focus_instructions: focusTopic.trim() || undefined,
            }
          : {
              source_text: sourceNotes.trim() || undefined,
              topic: focusTopic.trim() || undefined,
              count: cardCount,
              focus_instructions: focusTopic.trim() || undefined,
            };

      const response = await generateAIFlashcards(selectedDeckId, payload);
      setGeneratedCards(response.cards);
      setCurrentStep("preview");
      const count = response.generated_count ?? response.cards.length;
      if (onSuccess) {
        onSuccess(count, selectedDeckId);
      }
      if (onGenerationComplete) {
        onGenerationComplete();
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "AI card generation failed. Please try again.";
      setError(msg);
      setCurrentStep(sourceMode === "document" ? "chunks" : "source");
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-generator-title"
    >
      <div className="bg-[#FAF7ED] border-2 border-[#073B25] rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-[#252A26]">
        {/* Modal Header */}
        <div className="bg-[#073B25] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#052D1B]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#B7D82D] text-[#073B25] flex items-center justify-center font-bold shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="ai-generator-title"
                className="text-lg font-bold text-white tracking-wide"
              >
                AI Flashcard Generator
              </h2>
              <p className="text-xs text-[#FAF7ED]/80">
                Extract high-yield SuperMemo-2 spaced repetition cards with
                Gemini Flash
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-[#052D1B] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-Step Breadcrumb Bar */}
        <div className="bg-[#F1EBD9] px-6 py-2.5 border-b border-[#DEDCCF] flex items-center justify-between text-xs font-semibold text-[#777C76]">
          <div className="flex items-center gap-2">
            <span
              className={`flex items-center gap-1 ${
                currentStep === "source" ? "text-[#073B25] font-bold" : ""
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> 1. Topic & Source
            </span>
            {sourceMode === "document" && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-[#DEDCCF]" />
                <span
                  className={`flex items-center gap-1 ${
                    currentStep === "chunks" ? "text-[#073B25] font-bold" : ""
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" /> 2. Chunks
                </span>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-[#DEDCCF]" />
            <span
              className={`flex items-center gap-1 ${
                currentStep === "preview" ? "text-[#073B25] font-bold" : ""
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />{" "}
              {sourceMode === "document" ? "3." : "2."} Review Cards
            </span>
          </div>
          {currentStep === "chunks" && (
            <span className="text-[#073B25] bg-[#B7D82D]/20 px-2 py-0.5 rounded border border-[#B7D82D]/40">
              {selectedChunkIndices.length} of {chunks.length} chunks selected
            </span>
          )}
        </div>

        {/* Error Alert Banner */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-100 border border-red-300 rounded-lg flex items-start gap-2 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div className="flex-1">{error}</div>
            <button
              onClick={() => setError(null)}
              className="text-red-600 hover:text-red-900 font-bold"
            >
              &times;
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* STEP 1: SELECT SOURCE & TOPIC */}
          {currentStep === "source" && (
            <div className="space-y-5">
              {/* Target Deck Selection */}
              <div>
                <label className="block text-sm font-bold text-[#073B25] mb-1.5 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#D6A928]" /> Target Flashcard
                  Deck
                </label>
                {decks.length === 0 ? (
                  <p className="text-sm text-red-600 bg-red-50 p-2.5 rounded border border-red-200">
                    No flashcard decks found. Please create a deck on the
                    Flashcards page first.
                  </p>
                ) : (
                  <select
                    value={selectedDeckId}
                    onChange={(e) => setSelectedDeckId(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border-2 border-[#DEDCCF] rounded-lg text-[#252A26] font-medium focus:outline-none focus:border-[#073B25]"
                  >
                    {decks.map((deck) => (
                      <option
                        key={deck.id || deck.deck_id}
                        value={deck.deck_id || deck.id}
                      >
                        {deck.title} ({deck.subject || "General"})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Source Mode Toggle Tabs (Option 1) */}
              <div>
                <label className="block text-sm font-bold text-[#073B25] mb-2">
                  Generation Source
                </label>
                <div className="grid grid-cols-2 gap-2 bg-[#F1EBD9] p-1 rounded-lg border border-[#DEDCCF]">
                  <button
                    type="button"
                    onClick={() => setSourceMode("topic")}
                    className={`py-2 px-3 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 ${
                      sourceMode === "topic"
                        ? "bg-[#073B25] text-white shadow-sm"
                        : "text-[#777C76] hover:text-[#073B25]"
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    Study Topic & Notes (Guest Ready)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode("document")}
                    className={`py-2 px-3 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 ${
                      sourceMode === "document"
                        ? "bg-[#073B25] text-white shadow-sm"
                        : "text-[#777C76] hover:text-[#073B25]"
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    Document Vault
                  </button>
                </div>
              </div>

              {/* TAB 1: TOPIC & NOTES INPUT (Guest-friendly) */}
              {sourceMode === "topic" && (
                <div className="space-y-4 bg-white p-4 rounded-lg border-2 border-[#DEDCCF]">
                  <div>
                    <label className="block text-xs font-bold text-[#073B25] mb-1">
                      Focus Topic or Subject Area *
                    </label>
                    <input
                      type="text"
                      value={focusTopic}
                      onChange={(e) => setFocusTopic(e.target.value)}
                      placeholder="e.g. Distributed Consensus, Mitochondria Krebs Cycle, French Irregular Verbs..."
                      className="w-full px-3.5 py-2.5 bg-[#FAF7ED] border border-[#DEDCCF] rounded-lg text-xs font-medium text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#073B25] mb-1">
                      Paste Study Notes / Lecture Text (Optional)
                    </label>
                    <textarea
                      rows={4}
                      value={sourceNotes}
                      onChange={(e) => setSourceNotes(e.target.value)}
                      placeholder="Paste textbook excerpts, definitions, or syllabus points to ground the cards..."
                      className="w-full px-3.5 py-2 bg-[#FAF7ED] border border-[#DEDCCF] rounded-lg text-xs text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] leading-relaxed resize-none"
                    />
                  </div>

                  {/* Card Count Slider */}
                  <div className="pt-2 border-t border-[#DEDCCF] space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#073B25]">
                        Number of Cards to Generate
                      </label>
                      <span className="text-xs font-bold text-[#073B25] bg-[#B7D82D]/20 px-2 py-0.5 rounded border border-[#B7D82D]/40">
                        {cardCount} Cards
                      </span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="15"
                      step="1"
                      value={cardCount}
                      onChange={(e) =>
                        setCardCount(parseInt(e.target.value, 10))
                      }
                      className="w-full accent-[#073B25] cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: DOCUMENT VAULT SELECTION */}
              {sourceMode === "document" && (
                <div className="space-y-3">
                  {docsAuthError ? (
                    <div className="p-4 bg-[#F1EBD9] border border-[#DEDCCF] rounded-lg text-xs text-[#073B25] space-y-1">
                      <p className="font-bold">
                        Document Vault requires account authentication.
                      </p>
                      <p className="text-[#777C76]">
                        Sign in to link vault documents, or switch to the{" "}
                        <strong>&quot;Study Topic &amp; Notes&quot;</strong> tab
                        to generate flashcards as a guest!
                      </p>
                    </div>
                  ) : isLoadingDocs ? (
                    <div className="flex items-center justify-center p-8 bg-white border-2 border-[#DEDCCF] rounded-lg">
                      <Loader2 className="w-6 h-6 animate-spin text-[#073B25] mr-2" />
                      <span className="text-sm font-semibold text-[#777C76]">
                        Loading Document Vault...
                      </span>
                    </div>
                  ) : documents.length === 0 ? (
                    <div className="text-center p-8 bg-white border-2 border-[#DEDCCF] rounded-lg space-y-2">
                      <FileText className="w-10 h-10 text-[#777C76] mx-auto" />
                      <p className="text-sm font-bold text-[#252A26]">
                        No documents in vault
                      </p>
                      <p className="text-xs text-[#777C76]">
                        Upload study materials in Documents, or use the
                        &quot;Study Topic &amp; Notes&quot; tab above.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-56 overflow-y-auto p-1">
                      {documents.map((doc) => {
                        const isSelected = selectedDocId === doc.id;
                        return (
                          <div
                            key={doc.id}
                            onClick={() => setSelectedDocId(doc.id)}
                            className={`p-3.5 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between ${
                              isSelected
                                ? "bg-white border-[#073B25] shadow-md"
                                : "bg-white/80 border-[#DEDCCF] hover:border-[#073B25]/50"
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`p-2 rounded-md ${
                                  isSelected
                                    ? "bg-[#073B25] text-white"
                                    : "bg-[#F1EBD9] text-[#073B25]"
                                }`}
                              >
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-[#252A26] truncate">
                                  {doc.title || doc.filename}
                                </p>
                                <p className="text-xs text-[#777C76] mt-0.5">
                                  {doc.chunk_count || doc.total_chunks || 0}{" "}
                                  chunks •{" "}
                                  {doc.file_type?.toUpperCase() || "DOC"}
                                </p>
                              </div>
                            </div>
                            {isSelected && (
                              <div className="mt-2.5 pt-2 border-t border-[#DEDCCF] flex items-center justify-end text-xs font-bold text-[#073B25]">
                                <Check className="w-3.5 h-3.5 mr-1" /> Selected
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: CHUNK PICKER (FOR DOCUMENT MODE) */}
          {currentStep === "chunks" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#073B25]">
                    Select Source Text Chunks
                  </h3>
                  <p className="text-xs text-[#777C76]">
                    Select specific sections or synthesize across the entire
                    document.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={selectAllChunks}
                    className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F1EBD9] text-[#073B25] border border-[#DEDCCF] hover:bg-[#DEDCCF]"
                  >
                    Select All
                  </button>
                  <button
                    onClick={clearAllChunks}
                    className="text-xs font-semibold px-2.5 py-1 rounded bg-[#F1EBD9] text-[#777C76] border border-[#DEDCCF] hover:bg-[#DEDCCF]"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {isLoadingChunks ? (
                <div className="flex items-center justify-center p-8 bg-white border-2 border-[#DEDCCF] rounded-lg">
                  <Loader2 className="w-6 h-6 animate-spin text-[#073B25] mr-2" />
                  <span className="text-sm font-semibold text-[#777C76]">
                    Parsing Document Chunks...
                  </span>
                </div>
              ) : chunks.length === 0 ? (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-800">
                  No explicit chunks parsed. Full document text will be
                  synthesized.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {chunks.map((chunk, idx) => {
                    const isSelected = selectedChunkIndices.includes(idx);
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleChunk(idx)}
                        className={`p-3 rounded-lg border-2 cursor-pointer transition-colors flex items-start gap-3 ${
                          isSelected
                            ? "bg-white border-[#073B25]"
                            : "bg-[#F1EBD9]/40 border-[#DEDCCF] hover:border-[#777C76]"
                        }`}
                      >
                        <div className="mt-0.5 text-[#073B25]">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#073B25]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#777C76]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-[#073B25] bg-[#F1EBD9] px-1.5 py-0.5 rounded border border-[#DEDCCF]">
                              Chunk #{chunk.chunk_index ?? idx + 1}
                            </span>
                          </div>
                          <p className="text-xs text-[#252A26] line-clamp-2 leading-relaxed">
                            {chunk.text_content}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Generation Parameters */}
              <div className="bg-white p-4 rounded-lg border-2 border-[#DEDCCF] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#073B25]">
                    Number of Cards to Generate
                  </label>
                  <span className="text-xs font-bold text-[#073B25] bg-[#B7D82D]/20 px-2 py-0.5 rounded border border-[#B7D82D]/40">
                    {cardCount} Cards
                  </span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="15"
                  step="1"
                  value={cardCount}
                  onChange={(e) => setCardCount(parseInt(e.target.value, 10))}
                  className="w-full accent-[#073B25] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* STEP 3: GENERATING VIEW */}
          {currentStep === "generating" && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#073B25] text-[#B7D82D] flex items-center justify-center shadow-lg animate-pulse">
                <Sparkles className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#073B25]">
                  Extracting Atomic Flashcards with Gemini Flash
                </h3>
                <p className="text-xs text-[#777C76] max-w-sm">
                  Synthesizing key concepts, active recall prompts, and
                  progressive hints according to SuperMemo-2 rules...
                </p>
              </div>
            </div>
          )}

          {/* STEP 4: PREVIEW GENERATED CARDS */}
          {currentStep === "preview" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-[#DEDCCF]">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-[#B7D82D] text-[#073B25] flex items-center justify-center font-bold text-xs">
                    <Check className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-[#073B25]">
                    Successfully Created {generatedCards.length} Flashcards
                  </span>
                </div>
                <span className="text-xs text-[#777C76]">Saved to deck</span>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {generatedCards.map((card, idx) => (
                  <div
                    key={card.id || card.card_id || idx}
                    className="p-3.5 bg-white rounded-lg border-2 border-[#DEDCCF] space-y-2"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-[#073B25] bg-[#F1EBD9] px-2 py-0.5 rounded border border-[#DEDCCF]">
                        Card #{idx + 1}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#073B25]">
                        Question:
                      </p>
                      <p className="text-xs text-[#252A26] mt-0.5 leading-relaxed font-medium">
                        {card.front}
                      </p>
                    </div>
                    <div className="pt-1.5 border-t border-[#FAF7ED]">
                      <p className="text-xs font-bold text-[#252A26]">
                        Answer:
                      </p>
                      <p className="text-xs text-[#777C76] mt-0.5 leading-relaxed">
                        {card.back}
                      </p>
                    </div>
                    {card.hints && card.hints.length > 0 && (
                      <div className="pt-1 flex items-start gap-1 text-[11px] text-[#D6A928]">
                        <Lightbulb className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <span>Hint: {card.hints.join(", ")}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-[#F1EBD9] px-6 py-4 border-t-2 border-[#DEDCCF] flex items-center justify-between">
          {currentStep === "source" && (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-[#777C76] hover:text-[#252A26] transition-colors"
              >
                Cancel
              </button>
              {sourceMode === "topic" ? (
                <button
                  onClick={handleGenerate}
                  disabled={
                    !selectedDeckId ||
                    (!focusTopic.trim() && !sourceNotes.trim())
                  }
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#073B25] text-[#B7D82D] text-xs font-bold hover:bg-[#052D1B] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate {cardCount} Flashcards
                </button>
              ) : (
                <button
                  onClick={() => handleSelectDocument(selectedDocId)}
                  disabled={
                    !selectedDocId ||
                    !selectedDeckId ||
                    isLoadingChunks ||
                    docsAuthError
                  }
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#073B25] text-white text-xs font-bold hover:bg-[#052D1B] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isLoadingChunks ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      Next: Pick Chunks <ChevronRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </>
          )}

          {currentStep === "chunks" && (
            <>
              <button
                onClick={() => setCurrentStep("source")}
                className="flex items-center gap-1 px-4 py-2 text-xs font-bold text-[#073B25] hover:text-[#052D1B] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button
                onClick={handleGenerate}
                disabled={selectedChunkIndices.length === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#073B25] text-[#B7D82D] text-xs font-bold hover:bg-[#052D1B] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
              >
                <Sparkles className="w-4 h-4" />
                Generate {cardCount} Flashcards
              </button>
            </>
          )}

          {currentStep === "preview" && (
            <div className="w-full flex items-center justify-end gap-3">
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-[#073B25] text-white text-xs font-bold hover:bg-[#052D1B] transition-all"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
