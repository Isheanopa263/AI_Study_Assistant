"""
Service layer for Flashcard Decks and Flashcard Items.
Provides multi-tenant MongoDB persistence, atomic SM-2 spaced repetition updates,
cascade deletions, and deck aggregate metric synchronization.
"""
from datetime import datetime, timezone
import uuid
from typing import Dict, List, Optional, Tuple
from bson import ObjectId

from app.schemas.flashcards import (
    DeckCreate,
    DeckUpdate,
    FlashcardCreate,
    FlashcardUpdate,
    ReviewRating,
)
from app.services.sm2_service import (
    calculate_sm2_review,
    calculate_deck_mastery,
    is_card_due,
    DEFAULT_EASE_FACTOR,
)


class FlashcardService:
    """Service handling multi-tenant database operations for flashcards and decks."""

    def __init__(self, db):
        self.db = db
        self.decks_col = db.flashcard_decks
        self.cards_col = db.flashcards

    # =========================================================================
    # Deck CRUD Operations
    # =========================================================================
    async def create_deck(self, user_id: str, deck_in: DeckCreate) -> Dict:
        """Creates a new flashcard deck for the specified tenant."""
        now = datetime.now(timezone.utc)
        deck_id = f"deck_{uuid.uuid4().hex[:16]}"
        deck_doc = {
            "deck_id": deck_id,
            "user_id": user_id,
            "title": deck_in.title.strip(),
            "description": deck_in.description.strip() if deck_in.description else None,
            "subject": deck_in.subject.strip() if deck_in.subject else "General",
            "document_ids": deck_in.document_ids or [],
            "card_count": 0,
            "due_count": 0,
            "mastery_percentage": 0.0,
            "created_at": now,
            "updated_at": now,
        }
        result = await self.decks_col.insert_one(deck_doc)
        deck_doc["id"] = str(result.inserted_id)
        deck_doc["_id"] = str(result.inserted_id)
        return deck_doc

    async def get_decks(
        self, user_id: str, skip: int = 0, limit: int = 100, subject: Optional[str] = None
    ) -> Tuple[List[Dict], int]:
        """Retrieves paginated decks belonging to the user, with optional subject filtering."""
        query: Dict = {"user_id": user_id}
        if subject:
            query["subject"] = subject
        total = await self.decks_col.count_documents(query)
        cursor = (
            self.decks_col.find(query)
            .sort("created_at", -1)
            .skip(skip)
            .limit(limit)
        )
        decks = []
        async for doc in cursor:
            doc["id"] = str(doc["_id"])
            decks.append(doc)
        return decks, total

    async def get_deck_by_id(self, user_id: str, deck_id: str) -> Optional[Dict]:
        """Retrieves a single deck ensuring tenant isolation, matching either deck_id or _id."""
        query_conditions = [{"deck_id": deck_id}]
        if ObjectId.is_valid(deck_id):
            query_conditions.append({"_id": ObjectId(deck_id)})
        doc = await self.decks_col.find_one({
            "$and": [
                {"user_id": user_id},
                {"$or": query_conditions},
            ]
        })
        if doc:
            doc["id"] = str(doc["_id"])
        return doc

    async def update_deck(self, user_id: str, deck_id: str, deck_update: DeckUpdate) -> Optional[Dict]:
        """Updates an existing deck's metadata."""
        update_data = {
            k: v for k, v in deck_update.model_dump(exclude_unset=True).items() if v is not None
        }
        if not update_data:
            return await self.get_deck_by_id(user_id, deck_id)
        update_data["updated_at"] = datetime.now(timezone.utc)
        query_conditions = [{"deck_id": deck_id}]
        if ObjectId.is_valid(deck_id):
            query_conditions.append({"_id": ObjectId(deck_id)})
        result = await self.decks_col.find_one_and_update(
            {"$and": [{"user_id": user_id}, {"$or": query_conditions}]},
            {"$set": update_data},
            return_document=True,
        )
        if result:
            result["id"] = str(result["_id"])
        return result

    async def delete_deck(self, user_id: str, deck_id: str) -> bool:
        """Deletes a deck and cascades deletion to all associated flashcards."""
        query_conditions = [{"deck_id": deck_id}]
        if ObjectId.is_valid(deck_id):
            query_conditions.append({"_id": ObjectId(deck_id)})
        deck = await self.decks_col.find_one_and_delete({
            "$and": [{"user_id": user_id}, {"$or": query_conditions}]
        })
        if not deck:
            return False
        canonical_id = deck.get("deck_id", deck_id)
        await self.cards_col.delete_many({
            "$and": [
                {"user_id": user_id},
                {"$or": [{"deck_id": canonical_id}, {"deck_id": deck_id}]},
            ]
        })
        return True

    # =========================================================================
    # Flashcard CRUD Operations
    # =========================================================================
    async def create_card(self, user_id: str, card_in: FlashcardCreate) -> Optional[Dict]:
        """Creates a new flashcard in the specified deck and updates parent deck metrics."""
        deck = await self.get_deck_by_id(user_id, card_in.deck_id)
        if not deck:
            return None
        canonical_deck_id = deck.get("deck_id", card_in.deck_id)
        now = datetime.now(timezone.utc)
        card_id = f"card_{uuid.uuid4().hex[:16]}"
        card_doc = {
            "card_id": card_id,
            "deck_id": canonical_deck_id,
            "user_id": user_id,
            "front": card_in.front.strip(),
            "back": card_in.back.strip(),
            "hints": card_in.hints or [],
            "ease_factor": DEFAULT_EASE_FACTOR,
            "interval_days": 0,
            "repetitions": 0,
            "next_review": now,  # Due immediately upon creation
            "last_review": None,
            "created_at": now,
        }
        result = await self.cards_col.insert_one(card_doc)
        card_doc["id"] = str(result.inserted_id)
        card_doc["_id"] = str(result.inserted_id)
        await self.sync_deck_metrics(user_id, canonical_deck_id)
        return card_doc

    async def get_cards_by_deck(self, user_id: str, deck_id: str) -> List[Dict]:
        """Retrieves all cards belonging to a deck for the authenticated user."""
        query_conditions = [{"deck_id": deck_id}]
        deck = await self.get_deck_by_id(user_id, deck_id)
        if deck and deck.get("deck_id") and deck.get("deck_id") != deck_id:
            query_conditions.append({"deck_id": deck["deck_id"]})
        if ObjectId.is_valid(deck_id):
            query_conditions.append({"deck_id": str(ObjectId(deck_id))})

        cursor = self.cards_col.find({
            "$and": [
                {"user_id": user_id},
                {"$or": query_conditions},
            ]
        }).sort("created_at", 1)
        cards = []
        async for doc in cursor:
            doc["id"] = str(doc["_id"])
            cards.append(doc)
        return cards

    async def get_due_cards(self, user_id: str, deck_id: Optional[str] = None) -> List[Dict]:
        """Retrieves all cards currently due for review (next_review <= NOW)."""
        now = datetime.now(timezone.utc)
        query: Dict = {
            "user_id": user_id,
            "next_review": {"$lte": now},
        }
        if deck_id:
            deck = await self.get_deck_by_id(user_id, deck_id)
            canonical_id = deck.get("deck_id", deck_id) if deck else deck_id
            query["$or"] = [{"deck_id": canonical_id}, {"deck_id": deck_id}]

        cursor = self.cards_col.find(query).sort("next_review", 1)
        due_cards = []
        async for doc in cursor:
            doc["id"] = str(doc["_id"])
            due_cards.append(doc)
        return due_cards

    async def get_card_by_id(self, user_id: str, card_id: str) -> Optional[Dict]:
        """Retrieves a single card by its card_id ensuring tenant scoping."""
        query_conditions = [{"card_id": card_id}]
        if ObjectId.is_valid(card_id):
            query_conditions.append({"_id": ObjectId(card_id)})
        doc = await self.cards_col.find_one({
            "$and": [
                {"user_id": user_id},
                {"$or": query_conditions},
            ]
        })
        if doc:
            doc["id"] = str(doc["_id"])
        return doc

    async def update_card(self, user_id: str, card_id: str, card_update: FlashcardUpdate) -> Optional[Dict]:
        """Updates content (front, back, hints) of an existing card."""
        update_data = {
            k: v for k, v in card_update.model_dump(exclude_unset=True).items() if v is not None
        }
        if not update_data:
            return await self.get_card_by_id(user_id, card_id)

        query_conditions = [{"card_id": card_id}]
        if ObjectId.is_valid(card_id):
            query_conditions.append({"_id": ObjectId(card_id)})

        result = await self.cards_col.find_one_and_update(
            {"$and": [{"user_id": user_id}, {"$or": query_conditions}]},
            {"$set": update_data},
            return_document=True,
        )
        if result:
            result["id"] = str(result["_id"])
        return result

    async def delete_card(self, user_id: str, card_id: str) -> bool:
        """Deletes a card and resynchronizes the parent deck's aggregate metrics."""
        query_conditions = [{"card_id": card_id}]
        if ObjectId.is_valid(card_id):
            query_conditions.append({"_id": ObjectId(card_id)})

        card = await self.cards_col.find_one_and_delete({
            "$and": [{"user_id": user_id}, {"$or": query_conditions}]
        })
        if not card:
            return False
        await self.sync_deck_metrics(user_id, card["deck_id"])
        return True

    # =========================================================================
    # SM-2 Review Recording & Metric Synchronization
    # =========================================================================
    async def record_review(
        self, user_id: str, card_id: str, rating: ReviewRating
    ) -> Optional[Dict]:
        """
        Processes a flashcard review rating, calculates SM-2 values,
        updates the card in MongoDB, and updates deck mastery metrics.
        """
        card = await self.get_card_by_id(user_id, card_id)
        if not card:
            return None
        now = datetime.now(timezone.utc)
        new_ef, new_interval, new_reps, next_review = calculate_sm2_review(
            current_ease_factor=card.get("ease_factor", DEFAULT_EASE_FACTOR),
            current_interval_days=card.get("interval_days", 0),
            current_repetitions=card.get("repetitions", 0),
            rating=int(rating),
            review_time=now,
        )
        update_fields = {
            "ease_factor": new_ef,
            "interval_days": new_interval,
            "repetitions": new_reps,
            "next_review": next_review,
            "last_review": now,
        }
        query_conditions = [{"card_id": card_id}]
        if ObjectId.is_valid(card_id):
            query_conditions.append({"_id": ObjectId(card_id)})

        updated_card = await self.cards_col.find_one_and_update(
            {"$and": [{"user_id": user_id}, {"$or": query_conditions}]},
            {"$set": update_fields},
            return_document=True,
        )
        if updated_card:
            updated_card["id"] = str(updated_card["_id"])
            await self.sync_deck_metrics(user_id, updated_card["deck_id"])
        return updated_card

    async def sync_deck_metrics(self, user_id: str, deck_id: str) -> None:
        """
        Recalculates and updates card_count, due_count, and mastery_percentage on the parent deck.
        """
        deck = await self.get_deck_by_id(user_id, deck_id)
        canonical_deck_id = deck.get("deck_id", deck_id) if deck else deck_id

        cards = await self.get_cards_by_deck(user_id, canonical_deck_id)
        if not cards and canonical_deck_id != deck_id:
            cards = await self.get_cards_by_deck(user_id, deck_id)

        total_count, due_count, mastery_pct = calculate_deck_mastery(cards)

        query_conditions = [{"deck_id": deck_id}, {"deck_id": canonical_deck_id}]
        if ObjectId.is_valid(deck_id):
            query_conditions.append({"_id": ObjectId(deck_id)})

        await self.decks_col.update_one(
            {"$and": [{"user_id": user_id}, {"$or": query_conditions}]},
            {
                "$set": {
                    "card_count": total_count,
                    "due_count": due_count,
                    "mastery_percentage": mastery_pct,
                    "updated_at": datetime.now(timezone.utc),
                }
            },
        )