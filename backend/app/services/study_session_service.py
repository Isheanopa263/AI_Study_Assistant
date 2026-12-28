"""
Study Session and Queue Scheduling Service.
Orchestrates prioritized study queue assembly, active session state management,
intra-session lapse re-queuing, and immutable review audit logging.
"""

from datetime import datetime, timezone
import uuid
from typing import Dict, List, Optional, Tuple

from app.schemas.flashcards import (
    ReviewRating,
    SessionCompleteResponse,
    SessionReviewResponse,
    StudyQueueResponse,
    StudySessionResponse,
)
from app.services.flashcard_service import FlashcardService
from app.services.sm2_service import calculate_sm2_review, DEFAULT_EASE_FACTOR


class StudySessionService:
    """Manages active spaced repetition study sessions and audit trails."""

    def __init__(self, db):
        self.db = db
        self.sessions_col = db.flashcard_sessions
        self.reviews_col = db.flashcard_reviews
        self.flashcard_service = FlashcardService(db)

    async def get_study_queue(
        self, user_id: str, deck_id: str, max_new: int = 20, max_review: int = 50
    ) -> Tuple[List[Dict], int, int]:
        """
        Assembles a prioritized study queue combining overdue cards and new cards.
        Returns: (queue_cards, overdue_count, new_count)
        """
        now = datetime.now(timezone.utc)

        # 1. Overdue cards (cards that have been reviewed before, next_review <= now)
        overdue_cursor = (
            self.db.flashcards.find(
                {
                    "deck_id": deck_id,
                    "user_id": user_id,
                    "repetitions": {"$gt": 0},
                    "next_review": {"$lte": now},
                }
            )
            .sort("next_review", 1)
            .limit(max_review)
        )
        overdue_cards = []
        async for doc in overdue_cursor:
            doc["id"] = str(doc["_id"])
            overdue_cards.append(doc)

        # 2. New unstudied cards (repetitions == 0)
        new_cursor = (
            self.db.flashcards.find(
                {
                    "deck_id": deck_id,
                    "user_id": user_id,
                    "repetitions": 0,
                }
            )
            .sort("created_at", 1)
            .limit(max_new)
        )
        new_cards = []
        async for doc in new_cursor:
            doc["id"] = str(doc["_id"])
            new_cards.append(doc)

        combined_queue = overdue_cards + new_cards
        return combined_queue, len(overdue_cards), len(new_cards)

    async def start_session(
        self, user_id: str, deck_id: str, max_new: int = 20, max_review: int = 50
    ) -> Dict:
        """
        Initializes an active study session with an assembled card queue.
        """
        deck = await self.flashcard_service.get_deck_by_id(user_id, deck_id)
        if not deck:
            raise ValueError(f"Deck '{deck_id}' not found.")

        queue, _, _ = await self.get_study_queue(
            user_id=user_id, deck_id=deck_id, max_new=max_new, max_review=max_review
        )

        now = datetime.now(timezone.utc)
        session_id = f"sess_{uuid.uuid4().hex[:16]}"
        card_ids_queue = [c["card_id"] for c in queue]

        session_doc = {
            "session_id": session_id,
            "deck_id": deck_id,
            "user_id": user_id,
            "total_cards": len(queue),
            "card_ids_queue": card_ids_queue,  # Remaining card IDs to review
            "cards_reviewed": 0,
            "correct_count": 0,
            "lapse_count": 0,
            "is_completed": len(queue) == 0,
            "started_at": now,
            "completed_at": now if len(queue) == 0 else None,
            "created_at": now,
        }

        await self.sessions_col.insert_one(session_doc)
        session_doc["id"] = str(session_doc.get("_id", session_id))
        session_doc["cards_remaining"] = len(card_ids_queue)
        session_doc["queue"] = queue
        return session_doc

    async def record_session_review(
        self, user_id: str, session_id: str, card_id: str, rating: ReviewRating, time_spent_seconds: int = 0
    ) -> SessionReviewResponse:
        """
        Processes a review inside an active session:
        - Updates card SM-2 state
        - Logs review in flashcard_reviews
        - Re-queues card if rating < 3 (Lapse)
        - Updates active session metrics
        """
        session = await self.sessions_col.find_one({"session_id": session_id, "user_id": user_id})
        if not session:
            raise ValueError(f"Session '{session_id}' not found.")

        card = await self.flashcard_service.get_card_by_id(user_id, card_id)
        if not card:
            raise ValueError(f"Card '{card_id}' not found.")

        now = datetime.now(timezone.utc)
        old_ef = card.get("ease_factor", DEFAULT_EASE_FACTOR)
        old_interval = card.get("interval_days", 0)

        # 1. Compute SM-2 state update
        new_ef, new_interval, new_reps, next_review = calculate_sm2_review(
            current_ease_factor=old_ef,
            current_interval_days=old_interval,
            current_repetitions=card.get("repetitions", 0),
            rating=int(rating),
            review_time=now,
        )

        # 2. Persist updated card state
        await self.db.flashcards.update_one(
            {"card_id": card_id, "user_id": user_id},
            {
                "$set": {
                    "ease_factor": new_ef,
                    "interval_days": new_interval,
                    "repetitions": new_reps,
                    "next_review": next_review,
                    "last_review": now,
                }
            },
        )

        # 3. Insert immutable audit log into flashcard_reviews
        review_id = f"rev_{uuid.uuid4().hex[:16]}"
        review_log = {
            "review_id": review_id,
            "session_id": session_id,
            "card_id": card_id,
            "deck_id": session["deck_id"],
            "user_id": user_id,
            "rating": int(rating),
            "old_ease_factor": old_ef,
            "new_ease_factor": new_ef,
            "old_interval_days": old_interval,
            "new_interval_days": new_interval,
            "time_spent_seconds": max(0, time_spent_seconds),
            "created_at": now,
        }
        await self.reviews_col.insert_one(review_log)

        # 4. Handle intra-session queue progression
        queue = session.get("card_ids_queue", [])
        if card_id in queue:
            queue.remove(card_id)

        requeued = False
        if int(rating) < 3:
            # Lapse: re-insert card at end of active session queue
            queue.append(card_id)
            requeued = True

        is_completed = len(queue) == 0
        correct_inc = 1 if int(rating) >= 3 else 0
        lapse_inc = 1 if int(rating) < 3 else 0

        await self.sessions_col.update_one(
            {"session_id": session_id, "user_id": user_id},
            {
                "$set": {
                    "card_ids_queue": queue,
                    "is_completed": is_completed,
                    "completed_at": now if is_completed else None,
                },
                "$inc": {
                    "cards_reviewed": 1,
                    "correct_count": correct_inc,
                    "lapse_count": lapse_inc,
                },
            },
        )

        # Synchronize parent deck aggregate metrics
        await self.flashcard_service.sync_deck_metrics(user_id, session["deck_id"])

        message = (
            "Card scheduled for repetition at the end of this session."
            if requeued
            else "Card review recorded successfully."
        )

        return SessionReviewResponse(
            session_id=session_id,
            card_id=card_id,
            rating=rating,
            ease_factor=new_ef,
            interval_days=new_interval,
            repetitions=new_reps,
            next_review=next_review,
            requeued_in_session=requeued,
            cards_remaining=len(queue),
            message=message,
        )

    async def complete_session(self, user_id: str, session_id: str) -> SessionCompleteResponse:
        """
        Finalizes an active study session and computes duration and accuracy percentage.
        """
        now = datetime.now(timezone.utc)
        session = await self.sessions_col.find_one_and_update(
            {"session_id": session_id, "user_id": user_id},
            {
                "$set": {
                    "is_completed": True,
                    "completed_at": now,
                    "card_ids_queue": [],
                }
            },
            return_document=True,
        )
        if not session:
            raise ValueError(f"Session '{session_id}' not found.")

        started_at = session.get("started_at", now)
        if started_at.tzinfo is None:
            started_at = started_at.replace(tzinfo=timezone.utc)

        duration = max(0, int((now - started_at).total_seconds()))
        cards_reviewed = session.get("cards_reviewed", 0)
        correct_count = session.get("correct_count", 0)
        lapse_count = session.get("lapse_count", 0)

        accuracy = (
            round((correct_count / cards_reviewed) * 100.0, 1) if cards_reviewed > 0 else 0.0
        )

        return SessionCompleteResponse(
            session_id=session_id,
            deck_id=session["deck_id"],
            total_cards=session.get("total_cards", 0),
            cards_reviewed=cards_reviewed,
            correct_count=correct_count,
            lapse_count=lapse_count,
            accuracy_percentage=accuracy,
            duration_seconds=duration,
            completed_at=now,
            message="Study session completed successfully! Outstanding work.",
        )