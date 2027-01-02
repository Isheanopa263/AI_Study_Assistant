// frontend/src/pages/DeckInspectorPage.tsx

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Layers,
  Sparkles,
  Plus,
  Search,
  Download,
  Play,
  Edit2,
  Trash2,
  AlertCircle,
  HelpCircle,
} from "lucide-react";
import {
  FlashcardDeck,
  Flashcard,
  CardState,
  CreateCardPayload,
  UpdateCardPayload,
} from "../types/flashcard";
import {
  getDeckById,
  getCardsInDeck,
  createCardInDeck,
  updateCard,
  deleteCard,
  deleteDeck,
} from "../api/flashcardsApi";
import { CardEditorModal } from "../components/CardEditorModal";
import { DeckExportModal } from "../components/DeckExportModal";
import { AIGeneratorModal } from "../components/AIGeneratorModal";

export const DeckInspectorPage: React.FC = () => {
  const { deckId } = useParams<{ deckId: string }>();
  const navigate = useNavigate();
  const [deck, setDeck] = useState<FlashcardDeck | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | CardState>("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modals
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isAIGeneratorOpen, setIsAIGeneratorOpen] = useState(false);

  // Fetch Deck & Cards
  const loadDeckData = useCallback(async () => {
    if (!deckId) return;
    try {
      setIsLoading(true);
      setError(null);
      const [fetchedDeck, fetchedCards] = await Promise.all([
        getDeckById(deckId),
        getCardsInDeck(deckId),
      ]);
      setDeck(fetchedDeck);
      setCards(fetchedCards);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load deck details.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [deckId]);

  useEffect(() => {
    loadDeckData();
  }, [loadDeckData]);

  // Card CRUD Handlers
  const handleOpenCreateCard = () => {
    setEditingCard(null);
    setIsEditorOpen(true);
  };

  const handleOpenEditCard = (card: Flashcard) => {
    setEditingCard(card);
    setIsEditorOpen(true);
  };

  const handleSaveCard = async (
    payload: CreateCardPayload | UpdateCardPayload,
  ) => {
    if (!deckId) return;
    if (editingCard) {
      // Update existing card
      const updated = await updateCard(editingCard.card_id, payload);
      setCards((prev) =>
        prev.map((c) => (c.card_id === updated.card_id ? updated : c)),
      );
    } else {
      // Create new card
      const created = await createCardInDeck(
        deckId,
        payload as CreateCardPayload,
      );
      setCards((prev) => [created, ...prev]);
    }
    // Refresh deck metrics
    const refreshedDeck = await getDeckById(deckId);
    setDeck(refreshedDeck);
  };

  const handleDeleteCard = async (cardId: string) => {
    if (
      !window.confirm("Are you sure you want to permanently delete this card?")
    )
      return;
    try {
      await deleteCard(cardId);
      setCards((prev) => prev.filter((c) => c.card_id !== cardId));
      if (deckId) {
        const refreshedDeck = await getDeckById(deckId);
        setDeck(refreshedDeck);
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete card.");
    }
  };

  const handleDeleteDeck = async () => {
    if (!deck || !deckId) return;
    if (
      !window.confirm(
        `Are you sure you want to delete deck "${deck.title}" and all ${cards.length} cards? This action cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      await deleteDeck(deckId);
      navigate("/flashcards");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to delete deck.");
    }
  };

  // Collect all unique tags
  const allTags = Array.from(new Set(cards.flatMap((c) => c.tags || [])));

  // Filter & Search Logic
  const filteredCards = cards.filter((card) => {
    // State Filter
    if (stateFilter !== "all" && card.state !== stateFilter) return false;
    // Tag Filter
    if (selectedTag && (!card.tags || !card.tags.includes(selectedTag)))
      return false;
    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inFront = card.front.toLowerCase().includes(q);
      const inBack = card.back.toLowerCase().includes(q);
      const inHint = card.hint?.toLowerCase().includes(q);
      const inTags = card.tags?.some((t) => t.toLowerCase().includes(q));
      if (!inFront && !inBack && !inHint && !inTags) return false;
    }
    return true;
  });

  const getStatusBadge = (state?: CardState) => {
    const s = state || "new";
    switch (s) {
      case "new":
        return (
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#B7D82D]/20 text-[#073B25] border border-[#B7D82D]">
            New
          </span>
        );
      case "learning":
        return (
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#D6A928]/20 text-[#073B25] border border-[#D6A928]">
            Learning
          </span>
        );
      case "review":
        return (
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#073B25]/10 text-[#073B25] border border-[#073B25]">
            Review
          </span>
        );
      case "lapsed":
        return (
          <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-red-100 text-red-800 border border-red-300">
            Lapsed
          </span>
        );
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 space-y-4">
        <div className="w-12 h-12 border-4 border-[#073B25] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-[#073B25]">
          Loading Deck Inspector...
        </p>
      </div>
    );
  }

  if (error || !deck) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="p-6 bg-[#FFFFFF] border-2 border-red-300 rounded-2xl text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
          <h2 className="text-xl font-bold text-[#073B25]">
            Unable to Load Deck
          </h2>
          <p className="text-sm text-[#777C76]">
            {error || "Deck not found or access denied."}
          </p>
          <button
            onClick={() => navigate("/flashcards")}
            className="inline-flex items-center space-x-2 px-5 py-2.5 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Flashcards</span>
          </button>
        </div>
      </div>
    );
  }

  const dueCount = cards.filter((c) => {
    const dueTimeStr = c.due_date || c.next_review;
    if (!dueTimeStr) return true;
    return new Date(dueTimeStr).getTime() <= Date.now() || c.state === "new";
  }).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-200">
      {/* Top Navigation & Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate("/flashcards")}
          className="inline-flex items-center space-x-2 text-xs font-bold text-[#777C76] hover:text-[#073B25] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Decks</span>
        </button>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsExportOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-[#FFFFFF] border-2 border-[#DEDCCF] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#FAF7ED] transition-colors"
          >
            <Download className="w-4 h-4 text-[#777C76]" />
            <span>Export Studio</span>
          </button>
          <button
            onClick={handleDeleteDeck}
            className="p-2 border-2 border-red-200 bg-[#FFFFFF] text-red-600 rounded-xl hover:bg-red-50 transition-colors"
            title="Delete Deck"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Deck Overview Banner */}
      <div className="bg-[#FFFFFF] border-2 border-[#073B25] rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#073B25] text-[#FAF7ED]">
                Deck Inspector
              </span>
              {deck.tags?.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF7ED] text-[#073B25] border border-[#DEDCCF]"
                >
                  #{t}
                </span>
              ))}
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-[#073B25] tracking-tight">
              {deck.title}
            </h1>
            <p className="text-sm text-[#777C76] max-w-3xl leading-relaxed">
              {deck.description ||
                "No description provided for this study deck."}
            </p>
          </div>

          {/* Action Suite */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsAIGeneratorOpen(true)}
              className="flex items-center space-x-2 px-4 py-2.5 bg-[#FAF7ED] border-2 border-[#073B25] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#F1EBD9] transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#D6A928]" />
              <span>Generate with AI</span>
            </button>
            <button
              onClick={handleOpenCreateCard}
              className="flex items-center space-x-2 px-4 py-2.5 bg-[#F1EBD9] border-2 border-[#073B25] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#DEDCCF] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Card</span>
            </button>
            <button
              onClick={() => navigate(`/flashcards/${deck.deck_id}/study`)}
              className="flex items-center space-x-2 px-6 py-2.5 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl hover:bg-[#052D1B] transition-colors shadow-md"
            >
              <Play className="w-4 h-4 text-[#B7D82D]" />
              <span>Study Deck ({dueCount} Due)</span>
            </button>
          </div>
        </div>

        {/* SM-2 Metric Counters Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-6 border-t border-[#DEDCCF]">
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-[#073B25]">
              {cards.length}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              Total Cards
            </div>
          </div>
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-[#073B25]">
              {deck.new_cards ?? 0}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              New
            </div>
          </div>
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-[#D6A928]">
              {deck.learning_cards ?? 0}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              Learning
            </div>
          </div>
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-[#073B25]">
              {deck.review_cards ?? 0}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              Review
            </div>
          </div>
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-red-600">
              {deck.lapsed_cards ?? 0}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              Lapsed
            </div>
          </div>
          <div className="p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-2xl text-center">
            <div className="text-xl font-black text-[#073B25]">
              {deck.retention_rate
                ? `${Math.round(deck.retention_rate)}%`
                : "100%"}
            </div>
            <div className="text-[11px] font-bold text-[#777C76] uppercase">
              Retention
            </div>
          </div>
        </div>
      </div>

      {/* Cards Table & Filter Section */}
      <div className="bg-[#FFFFFF] border-2 border-[#073B25] rounded-3xl p-6 shadow-sm space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#777C76] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cards by question, answer, hint or tag..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#FAF7ED] border-2 border-[#DEDCCF] rounded-xl text-xs text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25] transition-colors"
            />
          </div>

          {/* State & Tag Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1 p-1 bg-[#FAF7ED] border border-[#DEDCCF] rounded-xl">
              {(["all", "new", "learning", "review", "lapsed"] as const).map(
                (st) => (
                  <button
                    key={st}
                    onClick={() => setStateFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                      stateFilter === st
                        ? "bg-[#073B25] text-[#FAF7ED]"
                        : "text-[#777C76] hover:text-[#073B25]"
                    }`}
                  >
                    {st}
                  </button>
                ),
              )}
            </div>
            {allTags.length > 0 && (
              <select
                value={selectedTag || ""}
                onChange={(e) =>
                  setSelectedTag(e.target.value ? e.target.value : null)
                }
                className="px-3 py-2 bg-[#FAF7ED] border border-[#DEDCCF] rounded-xl text-xs font-bold text-[#073B25] focus:outline-none"
              >
                <option value="">All Tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Card Table / Grid */}
        {filteredCards.length === 0 ? (
          <div className="p-12 text-center space-y-3 bg-[#FAF7ED] border-2 border-dashed border-[#DEDCCF] rounded-2xl">
            <Layers className="w-10 h-10 text-[#777C76] mx-auto" />
            <h3 className="text-base font-bold text-[#073B25]">
              No Flashcards Found
            </h3>
            <p className="text-xs text-[#777C76] max-w-sm mx-auto">
              {searchQuery || stateFilter !== "all" || selectedTag
                ? "Try adjusting your search query or filters."
                : "This deck does not contain any flashcards yet. Add your first card or generate them with AI."}
            </p>
            <div className="pt-2 flex items-center justify-center space-x-3">
              <button
                onClick={handleOpenCreateCard}
                className="px-4 py-2 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl"
              >
                Create Flashcard
              </button>
              <button
                onClick={() => setIsAIGeneratorOpen(true)}
                className="px-4 py-2 bg-[#FFFFFF] border-2 border-[#073B25] text-[#073B25] font-bold text-xs rounded-xl"
              >
                Generate with AI
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#DEDCCF] border border-[#DEDCCF] rounded-2xl overflow-hidden">
            {filteredCards.map((card, idx) => (
              <div
                key={card.card_id}
                className="p-4 md:p-5 bg-[#FFFFFF] hover:bg-[#FAF7ED]/60 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                {/* Left: Card Number & Prompt */}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono font-bold text-[#777C76] bg-[#FAF7ED] px-2 py-0.5 rounded border border-[#DEDCCF]">
                      #{idx + 1}
                    </span>
                    {getStatusBadge(card.state)}
                    {card.tags?.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] font-semibold text-[#073B25] bg-[#FAF7ED] px-2 py-0.5 rounded border border-[#DEDCCF]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                  {/* Front Prompt */}
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#073B25] uppercase tracking-wider">
                      Question / Prompt
                    </div>
                    <p className="text-sm font-bold text-[#252A26] leading-relaxed whitespace-pre-wrap">
                      {card.front}
                    </p>
                  </div>
                  {/* Back Answer */}
                  <div className="space-y-1 pt-1">
                    <div className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
                      Answer
                    </div>
                    <p className="text-xs font-medium text-[#777C76] leading-relaxed whitespace-pre-wrap">
                      {card.back}
                    </p>
                  </div>
                  {/* Hint if present */}
                  {(card.hint || (card.hints && card.hints.length > 0)) && (
                    <div className="flex items-center space-x-1.5 text-xs text-[#D6A928] font-semibold pt-1">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Hint: {card.hint || card.hints?.join(", ")}</span>
                    </div>
                  )}
                </div>

                {/* Right: SM-2 Metadata & Actions */}
                <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-start gap-4 shrink-0">
                  <div className="text-right text-[11px] text-[#777C76] space-y-0.5">
                    <div>
                      <strong>Interval:</strong> {card.interval_days ?? 0}d
                    </div>
                    <div>
                      <strong>Ease:</strong>{" "}
                      {(card.ease_factor ?? 2.5).toFixed(2)}
                    </div>
                    <div>
                      <strong>Reps:</strong> {card.repetitions ?? 0}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleOpenEditCard(card)}
                      className="p-2 bg-[#FAF7ED] border border-[#DEDCCF] rounded-lg text-[#073B25] hover:bg-[#DEDCCF] transition-colors"
                      title="Edit Card"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteCard(card.card_id)}
                      className="p-2 bg-[#FAF7ED] border border-[#DEDCCF] rounded-lg text-red-600 hover:bg-red-100 transition-colors"
                      title="Delete Card"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sub-Modals */}
      <CardEditorModal
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        onSubmit={handleSaveCard}
        initialCard={editingCard}
        deckTitle={deck.title}
      />
      <DeckExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        deck={deck}
        cards={cards}
      />
      <AIGeneratorModal
        isOpen={isAIGeneratorOpen}
        onClose={() => setIsAIGeneratorOpen(false)}
        decks={deck ? [deck] : []}
        preselectedDeckId={deck.deck_id}
        onGenerationComplete={loadDeckData}
      />
    </div>
  );
};
