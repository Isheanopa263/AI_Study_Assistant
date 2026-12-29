/**
 * FlashcardsPage: Primary study deck management vault.
 * Displays spaced repetition telemetry, subject taxonomy filter tabs,
 * real-time deck search, and deck creation modals.
 */

import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Brain,
  Calendar,
  Clock,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trophy,
  AlertCircle,
  X,
} from "lucide-react";

import { flashcardsApi } from "../api/flashcardsApi";
import { CreateDeckModal } from "../components/CreateDeckModal";
import { DeckCard } from "../components/DeckCard";
import { CreateDeckRequest, FlashcardDeck } from "../types/flashcard";

export const FlashcardsPage: React.FC = () => {
  const navigate = useNavigate();

  // State Management
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSubject, setSelectedSubject] = useState<string>("All");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Initial Load
  useEffect(() => {
    loadDecks();
  }, []);

  const loadDecks = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await flashcardsApi.listDecks();
      setDecks(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.detail ||
          "Failed to load study decks. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  // Subject Taxonomy Extraction
  const subjects = useMemo(() => {
    const unique = new Set<string>();
    decks.forEach((d) => {
      if (d.subject) unique.add(d.subject);
    });
    return ["All", ...Array.from(unique)];
  }, [decks]);

  // Telemetry Aggregations
  const telemetry = useMemo(() => {
    const totalDecks = decks.length;
    const totalCards = decks.reduce((acc, d) => acc + (d.card_count || 0), 0);
    const totalDue = decks.reduce((acc, d) => acc + (d.due_count || 0), 0);
    const avgMastery =
      totalDecks > 0
        ? Math.round(
            (decks.reduce((acc, d) => acc + (d.mastery_percentage || 0), 0) /
              totalDecks) *
              10,
          ) / 10
        : 0;

    return { totalDecks, totalCards, totalDue, avgMastery };
  }, [decks]);

  // Filtered Decks
  const filteredDecks = useMemo(() => {
    return decks.filter((deck) => {
      const matchesSubject =
        selectedSubject === "All" || deck.subject === selectedSubject;
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        deck.title.toLowerCase().includes(q) ||
        (deck.description && deck.description.toLowerCase().includes(q)) ||
        (deck.subject && deck.subject.toLowerCase().includes(q));

      return matchesSubject && matchesQuery;
    });
  }, [decks, selectedSubject, searchQuery]);

  // Handlers
  const handleCreateDeck = async (formData: CreateDeckRequest) => {
    try {
      const newDeck = await flashcardsApi.createDeck(formData);
      setDecks((prev) => [newDeck, ...prev]);
      setIsCreateModalOpen(false);
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Could not create deck.");
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this deck and all of its cards?",
      )
    ) {
      return;
    }
    try {
      await flashcardsApi.deleteDeck(deckId);
      setDecks((prev) => prev.filter((d) => d.deck_id !== deckId));
    } catch (err: any) {
      alert("Failed to delete deck.");
    }
  };

  const handleStudyDeck = (deckId: string) => {
    navigate(`/flashcards/${deckId}/study`);
  };

  return (
    <div className="flex-1 overflow-y-auto min-h-0 bg-[#FAF7ED] dark:bg-[#052D1B] text-[#252A26] dark:text-[#FAF7ED]">
      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header Title Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#DEDCCF] pb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#073B25] text-[#FFFFFF] rounded-lg">
                <Layers className="w-6 h-6" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-[#073B25]">
                Flashcards & Spaced Repetition
              </h1>
            </div>
            <p className="mt-1 text-sm text-[#777C76]">
              Master key concepts through SuperMemo-2 optimized daily retrieval
              practice.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#073B25] text-[#FFFFFF] font-medium rounded-lg hover:bg-[#052D1B] transition-colors shadow-none text-sm"
            >
              <Plus className="w-4 h-4 text-[#B7D82D]" />
              New Deck
            </button>

            <button
              onClick={() => navigate("/documents")}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D6A928] text-[#252A26] font-medium rounded-lg hover:bg-[#D6A928]/90 transition-colors shadow-none text-sm"
              title="Generate flashcards from documents in your vault"
            >
              <Sparkles className="w-4 h-4" />
              AI Generate
            </button>
          </div>
        </div>

        {/* Telemetry Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777C76]">
                Total Decks
              </span>
              <BookOpen className="w-4 h-4 text-[#073B25]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#073B25]">
              {telemetry.totalDecks}
            </p>
            <p className="text-xs text-[#777C76] mt-1">
              Organized study collections
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777C76]">
                Total Cards
              </span>
              <Brain className="w-4 h-4 text-[#073B25]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#252A26]">
              {telemetry.totalCards}
            </p>
            <p className="text-xs text-[#777C76] mt-1">Active memory traces</p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777C76]">
                Due For Review
              </span>
              <Clock className="w-4 h-4 text-[#D6A928]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#D6A928]">
              {telemetry.totalDue}
            </p>
            <p className="text-xs text-[#777C76] mt-1">
              Scheduled for study today
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777C76]">
                Average Mastery
              </span>
              <Trophy className="w-4 h-4 text-[#073B25]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#073B25]">
              {telemetry.avgMastery}%
            </p>
            <p className="text-xs text-[#777C76] mt-1">
              Long-term retention stability
            </p>
          </div>
        </div>

        {/* Controls: Search and Subject Taxonomy */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777C76]" />
              <input
                type="text"
                placeholder="Search decks by title or topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg text-sm text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777C76] hover:text-[#252A26]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Deck Counter */}
            <div className="text-sm text-[#777C76] self-center">
              Showing{" "}
              <strong className="text-[#252A26]">{filteredDecks.length}</strong>{" "}
              of {decks.length} decks
            </div>
          </div>

          {/* Subject Taxonomy Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {subjects.map((sub) => {
              const isActive = selectedSubject === sub;
              return (
                <button
                  key={sub}
                  onClick={() => setSelectedSubject(sub)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border ${
                    isActive
                      ? "bg-[#073B25] text-[#FAF7ED] border-[#073B25]"
                      : "bg-[#F1EBD9] text-[#252A26] border-[#DEDCCF] hover:bg-[#DEDCCF]"
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-[#FAF7ED] border border-red-300 rounded-lg p-4 flex items-center gap-3 text-red-700 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
            <button
              onClick={loadDecks}
              className="ml-auto underline font-medium"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="py-16 text-center text-[#777C76] space-y-3">
            <div className="w-8 h-8 border-2 border-[#073B25] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm">Loading your spaced repetition vault...</p>
          </div>
        )}

        {/* Empty States */}
        {!loading && decks.length === 0 && (
          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-12 text-center max-w-lg mx-auto space-y-4">
            <div className="w-12 h-12 bg-[#F1EBD9] text-[#073B25] rounded-full flex items-center justify-center mx-auto">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-[#073B25]">
              No study decks found
            </h3>
            <p className="text-sm text-[#777C76]">
              Create your first deck manually or use our AI distillation engine
              to extract atomic flashcards directly from your document vault.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="px-4 py-2 bg-[#073B25] text-[#FFFFFF] rounded-lg text-sm font-medium hover:bg-[#052D1B] transition-colors"
              >
                Create Deck
              </button>
              <button
                onClick={() => navigate("/documents")}
                className="px-4 py-2 bg-[#D6A928] text-[#252A26] rounded-lg text-sm font-medium hover:bg-[#D6A928]/90 transition-colors"
              >
                Pick Document
              </button>
            </div>
          </div>
        )}

        {!loading && decks.length > 0 && filteredDecks.length === 0 && (
          <div className="bg-[#FFFFFF] border border-[#DEDCCF] rounded-lg p-8 text-center max-w-md mx-auto space-y-3">
            <p className="text-sm text-[#777C76]">
              No decks found matching &quot;{searchQuery}&quot; in subject
              &quot;{selectedSubject}&quot;.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedSubject("All");
              }}
              className="text-sm font-medium text-[#073B25] underline"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Deck Card Grid */}
        {!loading && filteredDecks.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDecks.map((deck) => (
              <DeckCard
                key={deck.deck_id || deck.id}
                deck={deck}
                onDeleteDeck={handleDeleteDeck}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create Deck Modal */}
      <CreateDeckModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateDeck}
      />
    </div>
  );
};

export default FlashcardsPage;
