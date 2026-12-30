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
} from "lucide-react";
import { FlashcardDeck, FlashcardItem } from "../types/flashcard";
import { generateAIFlashcards } from "../api/flashcardsApi";
import { documentsApi } from "../api/services";
import { DocumentItem, DocumentChunk } from "../types/api";

interface AIGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: FlashcardDeck[];
  preselectedDeckId?: string | null;
  onSuccess: (newCardsCount: number, deckId: string) => void;
}

type Step = "document" | "chunks" | "generating" | "preview";

export const AIGeneratorModal: React.FC<AIGeneratorModalProps> = ({
  isOpen,
  onClose,
  decks,
  preselectedDeckId,
  onSuccess,
}) => {
  // Navigation & Step State
  const [currentStep, setCurrentStep] = useState<Step>("document");
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [isLoadingDocs, setIsLoadingDocs] = useState<boolean>(false);

  // Chunk State
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [selectedChunkIndices, setSelectedChunkIndices] = useState<number[]>(
    [],
  );
  const [isLoadingChunks, setIsLoadingChunks] = useState<boolean>(false);

  // Configuration Parameters
  const [cardCount, setCardCount] = useState<number>(5);
  const [focusInstructions, setFocusInstructions] = useState<string>("");

  // Generation Results
  const [generatedCards, setGeneratedCards] = useState<FlashcardItem[]>([]);

  // Initialize selected deck and load documents when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep("document");
      setError(null);
      setGeneratedCards([]);
      const defaultDeckId =
        decks.length > 0 ? decks[0].deck_id || decks[0].id : "";
      setSelectedDeckId(preselectedDeckId || defaultDeckId);
      loadDocuments();
    }
  }, [isOpen, preselectedDeckId, decks]);

  // Load user documents
  const loadDocuments = async () => {
    setIsLoadingDocs(true);
    setError(null);
    try {
      const res = await documentsApi.list(0, 100);
      const docs = res.documents;
      setDocuments(docs);
      if (docs.length > 0 && !selectedDocId) {
        setSelectedDocId(docs[0].id);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load documents";
      setError(msg);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  // Load chunks when a document is selected
  const handleSelectDocument = async (docId: string) => {
    setSelectedDocId(docId);
    setIsLoadingChunks(true);
    setError(null);
    try {
      const detail = await documentsApi.getById(docId);
      const fetchedChunks = detail.chunks;
      setChunks(fetchedChunks);
      // Select all chunks by default
      setSelectedChunkIndices(
        fetchedChunks.map((_: DocumentChunk, idx: number) => idx),
      );
      setCurrentStep("chunks");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load document chunks";
      setError(msg);
    } finally {
      setIsLoadingChunks(false);
    }
  };

  // Toggle single chunk selection
  const toggleChunk = (index: number) => {
    setSelectedChunkIndices((prev) =>
      prev.includes(index)
        ? prev.filter((i) => i !== index)
        : [...prev, index].sort((a, b) => a - b),
    );
  };

  // Bulk chunk selection
  const selectAllChunks = () => {
    setSelectedChunkIndices(chunks.map((_, idx) => idx));
  };

  const clearAllChunks = () => {
    setSelectedChunkIndices([]);
  };

  // Execute AI generation
  const handleGenerate = async () => {
    if (!selectedDeckId) {
      setError("Please select or create a target deck first.");
      return;
    }
    if (!selectedDocId) {
      setError("Please select a source document.");
      return;
    }
    if (selectedChunkIndices.length === 0) {
      setError("Please select at least one document chunk.");
      return;
    }

    setCurrentStep("generating");
    setError(null);

    try {
      const response = await generateAIFlashcards(selectedDeckId, {
        document_id: selectedDocId,
        chunk_indices:
          selectedChunkIndices.length === chunks.length
            ? undefined
            : selectedChunkIndices,
        count: cardCount,
        focus_instructions: focusInstructions.trim() || undefined,
      });

      setGeneratedCards(response.cards);
      setCurrentStep("preview");
      const count = response.generated_count ?? response.cards.length;
      onSuccess(count, selectedDeckId);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "AI card generation failed. Please try again.";
      setError(msg);
      setCurrentStep("chunks");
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
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#B7D82D] text-[#073B25] flex items-center justify-center font-bold">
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
                Extract grounded SuperMemo-2 cards from your verified documents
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
                currentStep === "document" ? "text-[#073B25] font-bold" : ""
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> 1. Select Document
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[#DEDCCF]" />
            <span
              className={`flex items-center gap-1 ${
                currentStep === "chunks" ? "text-[#073B25] font-bold" : ""
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> 2. Chunks & Options
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[#DEDCCF]" />
            <span
              className={`flex items-center gap-1 ${
                currentStep === "preview" ? "text-[#073B25] font-bold" : ""
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> 3. Review Cards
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
          {/* STEP 1: SELECT DOCUMENT & TARGET DECK */}
          {currentStep === "document" && (
            <div className="space-y-5">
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
                      <option key={deck.id} value={deck.deck_id || deck.id}>
                        {deck.title} ({deck.subject || "General"})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-[#073B25] mb-1.5 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#073B25]" /> Select Source
                  Document
                </label>
                <p className="text-xs text-[#777C76] mb-3">
                  Choose a parsed document from your vault to extract grounded
                  flashcards.
                </p>

                {isLoadingDocs ? (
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
                      No documents found in vault
                    </p>
                    <p className="text-xs text-[#777C76]">
                      Upload PDF, DOCX, or TXT study materials in the Documents
                      page first.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto p-1">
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
                                chunks • {doc.file_type?.toUpperCase() || "DOC"}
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
            </div>
          )}

          {/* STEP 2: CHUNK PICKER & PARAMETERS */}
          {currentStep === "chunks" && (
            <div className="space-y-6">
              {/* Chunk Selection Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#073B25]">
                    Select Source Text Chunks
                  </h3>
                  <p className="text-xs text-[#777C76]">
                    Select specific paragraphs or extract across the entire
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

              {/* Chunks List */}
              {isLoadingChunks ? (
                <div className="flex items-center justify-center p-8 bg-white border-2 border-[#DEDCCF] rounded-lg">
                  <Loader2 className="w-6 h-6 animate-spin text-[#073B25] mr-2" />
                  <span className="text-sm font-semibold text-[#777C76]">
                    Parsing Document Chunks...
                  </span>
                </div>
              ) : chunks.length === 0 ? (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-800">
                  No explicit chunks parsed. The full document text will be
                  processed.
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
                            {chunk.token_count && (
                              <span className="text-[10px] text-[#777C76]">
                                ~{chunk.token_count} tokens
                              </span>
                            )}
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
              <div className="bg-white p-4 rounded-lg border-2 border-[#DEDCCF] space-y-4">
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

                <div>
                  <label className="block text-xs font-bold text-[#073B25] mb-1">
                    Focus Guidance (Optional)
                  </label>
                  <input
                    type="text"
                    value={focusInstructions}
                    onChange={(e) => setFocusInstructions(e.target.value)}
                    placeholder="e.g., Focus on anatomical terms, enzymatic formulas, or definitions..."
                    className="w-full px-3 py-2 bg-[#FAF7ED] border border-[#DEDCCF] rounded-md text-xs text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: GENERATING LOADING VIEW */}
          {currentStep === "generating" && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#073B25] text-[#B7D82D] flex items-center justify-center shadow-lg animate-pulse">
                <Sparkles className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#073B25]">
                  Extracting Atomic Flashcards with Gemini
                </h3>
                <p className="text-xs text-[#777C76] max-w-sm">
                  Synthesizing key facts, active recall questions, and
                  progressive hints according to SuperMemo-2 formulation
                  rules...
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
          {currentStep === "document" && (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-[#777C76] hover:text-[#252A26] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSelectDocument(selectedDocId)}
                disabled={!selectedDocId || !selectedDeckId || isLoadingChunks}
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
            </>
          )}

          {currentStep === "chunks" && (
            <>
              <button
                onClick={() => setCurrentStep("document")}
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
