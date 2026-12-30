// frontend/src/pages/FlashcardsPage.tsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Layers,
  Plus,
  Sparkles,
  Search,
  BookOpen,
  Calendar,
  Award,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { FlashcardDeck } from "../types/flashcard";
import { getDecks, deleteDeck, createDeck } from "../api/flashcardsApi";
import { DeckCard } from "../components/DeckCard";
import { CreateDeckModal } from "../components/CreateDeckModal";
import { AIGeneratorModal } from "../components/AIGeneratorModal";

export const FlashcardsPage: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [isAIGeneratorOpen, setIsAIGeneratorOpen] = useState<boolean>(false);
  const [selectedDeckForAI, setSelectedDeckForAI] = useState<string | null>(
    null,
  );

  // Fetch all user decks
  const fetchDecks = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getDecks();
      setDecks(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to fetch flashcard decks";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDecks();
  }, []);

  // Handle deck deletion
  const handleDeleteDeck = async (deckId: string) => {
    if (!window.confirm("Are you sure you want to delete this deck?")) return;
    try {
      await deleteDeck(deckId);
      setDecks((prev) => prev.filter((d) => (d.deck_id || d.id) !== deckId));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete deck";
      setError(msg);
    }
  };

  // Filtered decks computation
  const filteredDecks = useMemo(() => {
    return decks.filter((deck) => {
      const q = searchQuery.toLowerCase().trim();
      const titleMatch = deck.title.toLowerCase().includes(q);
      const descMatch = deck.description?.toLowerCase().includes(q) ?? false;
      const subjectMatch = deck.subject?.toLowerCase().includes(q) ?? false;
      const tagMatch =
        deck.tags?.some((t) => t.toLowerCase().includes(q)) ?? false;

      const matchesSearch =
        !q || titleMatch || descMatch || subjectMatch || tagMatch;
      const matchesSubject =
        subjectFilter === "all" ||
        (deck.subject &&
          deck.subject.toLowerCase() === subjectFilter.toLowerCase()) ||
        (deck.tags &&
          deck.tags.some(
            (t) => t.toLowerCase() === subjectFilter.toLowerCase(),
          ));

      return matchesSearch && matchesSubject;
    });
  }, [decks, searchQuery, subjectFilter]);

  // Aggregate Vault Metrics
  const metrics = useMemo(() => {
    const totalDecks = decks.length;
    const totalCards = decks.reduce(
      (acc, d) => acc + (d.card_count ?? d.total_cards ?? 0),
      0,
    );
    const totalDue = decks.reduce((acc, d) => acc + (d.due_count ?? 0), 0);
    const avgMastery =
      totalDecks > 0
        ? Math.round(
            decks.reduce(
              (acc, d) => acc + (d.mastery_percentage ?? d.target_mastery ?? 0),
              0,
            ) / totalDecks,
          )
        : 0;
    return { totalDecks, totalCards, totalDue, avgMastery };
  }, [decks]);

  // Unique subject/tag list for filter dropdown
  const subjects = useMemo(() => {
    const set = new Set<string>();
    decks.forEach((d) => {
      if (d.subject && d.subject.trim()) {
        set.add(d.subject.trim());
      }
      if (d.tags && Array.isArray(d.tags)) {
        d.tags.forEach((t) => {
          if (t && t.trim()) set.add(t.trim());
        });
      }
    });
    return Array.from(set);
  }, [decks]);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#FAF7ED] text-[#252A26] pb-16">
      {/* Top Banner / Hero */}
      <div className="bg-[#073B25] text-white px-6 py-8 border-b-4 border-[#B7D82D]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#052D1B] border border-[#B7D82D]/40 text-[#B7D82D] text-xs font-bold tracking-wider uppercase">
              <Layers className="w-3.5 h-3.5" />
              <span>SuperMemo-2 Spaced Repetition</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Flashcard Vault & Review Studio
            </h1>
            <p className="text-sm text-[#FAF7ED]/80 max-w-xl">
              Master active recall through mathematically scheduled intervals.
              Create decks manually or generate grounded cards directly from
              your uploaded documents.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => {
                const firstId =
                  decks.length > 0 ? decks[0].deck_id || decks[0].id : null;
                setSelectedDeckForAI(firstId || null);
                setIsAIGeneratorOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#B7D82D] text-[#073B25] font-bold text-sm hover:bg-[#a2c222] transition-colors shadow-sm"
            >
              <Sparkles className="w-4 h-4 text-[#073B25]" />
              <span>Generate with AI</span>
            </button>
            <button
              onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#073B25] font-bold text-sm hover:bg-[#FAF7ED] transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4 text-[#073B25]" />
              <span>Create Deck</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 pt-8 space-y-8">
        {/* Metric Counter Ribbon */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border-2 border-[#DEDCCF] flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-[#FAF7ED] border border-[#DEDCCF] flex items-center justify-center text-[#073B25]">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
                Total Decks
              </p>
              <p className="text-2xl font-black text-[#073B25]">
                {metrics.totalDecks}
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border-2 border-[#DEDCCF] flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-[#FAF7ED] border border-[#DEDCCF] flex items-center justify-center text-[#073B25]">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
                Active Cards
              </p>
              <p className="text-2xl font-black text-[#073B25]">
                {metrics.totalCards}
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border-2 border-[#DEDCCF] flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-[#FAF7ED] border border-[#DEDCCF] flex items-center justify-center text-[#D6A928]">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
                Due Today
              </p>
              <p className="text-2xl font-black text-[#D6A928]">
                {metrics.totalDue}
              </p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border-2 border-[#DEDCCF] flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-lg bg-[#FAF7ED] border border-[#DEDCCF] flex items-center justify-center text-[#073B25]">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
                Average Mastery
              </p>
              <p className="text-2xl font-black text-[#073B25]">
                {metrics.avgMastery}%
              </p>
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-xl border-2 border-[#DEDCCF] flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777C76]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search decks by title, subject, or description..."
              className="w-full pl-10 pr-4 py-2 bg-[#FAF7ED] border-2 border-[#DEDCCF] rounded-lg text-sm text-[#252A26] placeholder-[#777C76] focus:outline-none focus:border-[#073B25]"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <span className="text-xs font-bold text-[#777C76] uppercase tracking-wider">
              Filter:
            </span>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-2 bg-[#FAF7ED] border-2 border-[#DEDCCF] rounded-lg text-sm text-[#252A26] font-semibold focus:outline-none focus:border-[#073B25]"
            >
              <option value="all">All Categories ({decks.length})</option>
              {subjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="p-4 bg-red-100 border-2 border-red-300 rounded-xl flex items-start gap-3 text-red-800">
            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-bold">Error loading flashcard decks</p>
              <p className="text-sm">{error}</p>
            </div>
            <button
              onClick={fetchDecks}
              className="px-3 py-1 bg-red-800 text-white rounded text-xs font-bold hover:bg-red-900"
            >
              Retry
            </button>
          </div>
        )}

        {/* Deck Grid Surface */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#073B25]" />
            <p className="text-sm font-semibold text-[#777C76]">
              Loading flashcard collection...
            </p>
          </div>
        ) : filteredDecks.length === 0 ? (
          <div className="py-16 px-6 bg-white border-2 border-dashed border-[#DEDCCF] rounded-2xl text-center space-y-4 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF7ED] border-2 border-[#DEDCCF] flex items-center justify-center text-[#777C76] mx-auto">
              <Layers className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#073B25]">
                {searchQuery || subjectFilter !== "all"
                  ? "No matching decks found"
                  : "No flashcard decks yet"}
              </h3>
              <p className="text-xs text-[#777C76]">
                {searchQuery || subjectFilter !== "all"
                  ? "Try clearing your search query or filter to view all decks."
                  : "Start your spaced repetition journey by creating a deck or extracting cards from your study documents."}
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={() => setIsCreateOpen(true)}
                className="px-4 py-2 bg-[#073B25] text-white text-xs font-bold rounded-lg hover:bg-[#052D1B] transition-colors"
              >
                Create First Deck
              </button>
              <button
                onClick={() => {
                  setSelectedDeckForAI(null);
                  setIsAIGeneratorOpen(true);
                }}
                className="px-4 py-2 bg-[#B7D82D] text-[#073B25] text-xs font-bold rounded-lg hover:bg-[#a2c222] transition-colors"
              >
                Generate with AI
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDecks.map((deck) => {
              const currentId = deck.deck_id || deck.id || "";
              return (
                <DeckCard
                  key={currentId}
                  deck={deck}
                  onDelete={handleDeleteDeck}
                  onDeleteDeck={handleDeleteDeck}
                  onGenerateAI={(deckId) => {
                    setSelectedDeckForAI(deckId);
                    setIsAIGeneratorOpen(true);
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Modals */}
      <CreateDeckModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={async (data) => {
          const newDeck = await createDeck(data);
          setDecks((prev) => [newDeck, ...prev]);
        }}
      />

      <AIGeneratorModal
        isOpen={isAIGeneratorOpen}
        onClose={() => {
          setIsAIGeneratorOpen(false);
          setSelectedDeckForAI(null);
        }}
        decks={decks}
        preselectedDeckId={selectedDeckForAI}
        onSuccess={(_count, _deckId) => {
          fetchDecks();
        }}
      />
    </div>
  );
};
