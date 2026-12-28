"""
Integration tests for Study Session Engine and Prioritized Queues.
Validates queue assembly, intra-session lapse re-queuing, review audit logs,
session summary statistics, and multi-tenant security.
"""

from datetime import datetime, timedelta, timezone
import pytest
from httpx import AsyncClient

from app.schemas.flashcards import ReviewRating
from app.main import app


@pytest.mark.asyncio
class TestStudySessionAPI:
    """Test suite for study queue assembly and session lifecycle."""

    async def test_study_queue_assembly_and_session_start(self, client: AsyncClient, auth_headers: dict):
        """Queue accurately distinguishes overdue cards from new cards."""
        # 1. Create deck
        deck_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Session Test Deck", "subject": "Biology"},
            headers=auth_headers,
        )
        assert deck_res.status_code == 201
        deck_id = deck_res.json()["deck_id"]

        # 2. Add 2 cards
        c1 = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "Q1 (New)", "back": "A1"},
            headers=auth_headers,
        )
        c2 = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "Q2 (Overdue)", "back": "A2"},
            headers=auth_headers,
        )
        c1_id = c1.json()["card_id"]
        c2_id = c2.json()["card_id"]

        # Make c2 overdue by updating repetitions > 0 and next_review in past
        db = app.state.db
        past_time = datetime.now(timezone.utc) - timedelta(days=2)
        await db.flashcards.update_one(
            {"card_id": c2_id},
            {"$set": {"repetitions": 2, "next_review": past_time}}
        )

        # 3. Check queue endpoint
        queue_res = await client.get(f"/api/flashcards/decks/{deck_id}/queue", headers=auth_headers)
        assert queue_res.status_code == 200
        q_data = queue_res.json()
        assert q_data["total_due"] == 2
        assert q_data["overdue_count"] == 1
        assert q_data["new_count"] == 1

        # 4. Start active study session
        start_res = await client.post(f"/api/flashcards/decks/{deck_id}/session/start", headers=auth_headers)
        assert start_res.status_code == 201
        sess = start_res.json()
        assert "sess_" in sess["session_id"]
        assert sess["total_cards"] == 2
        assert sess["cards_remaining"] == 2
        assert sess["is_completed"] is False

    async def test_session_review_with_lapse_requeuing(self, client: AsyncClient, auth_headers: dict):
        """Failing a card (Again) re-queues it in the active session; passing removes it."""
        deck_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Lapse Requeue Deck"},
            headers=auth_headers,
        )
        deck_id = deck_res.json()["deck_id"]

        c_res = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "Difficult Card", "back": "Hard Answer"},
            headers=auth_headers,
        )
        card_id = c_res.json()["card_id"]

        # Start session
        sess_res = await client.post(f"/api/flashcards/decks/{deck_id}/session/start", headers=auth_headers)
        session_id = sess_res.json()["session_id"]

        # 1. Review with AGAIN (1) -> Lapses, must remain in queue
        rev1 = await client.post(
            f"/api/flashcards/sessions/{session_id}/review",
            json={"card_id": card_id, "rating": ReviewRating.AGAIN, "time_spent_seconds": 8},
            headers=auth_headers,
        )
        assert rev1.status_code == 200
        r1_data = rev1.json()
        assert r1_data["requeued_in_session"] is True
        assert r1_data["cards_remaining"] == 1

        # Verify audit log was created in DB
        db = app.state.db
        log = await db.flashcard_reviews.find_one({"session_id": session_id, "card_id": card_id})
        assert log is not None
        assert log["rating"] == 1
        assert log["time_spent_seconds"] == 8

        # 2. Review again with GOOD (4) -> Passes, queue becomes empty
        rev2 = await client.post(
            f"/api/flashcards/sessions/{session_id}/review",
            json={"card_id": card_id, "rating": ReviewRating.GOOD, "time_spent_seconds": 4},
            headers=auth_headers,
        )
        assert rev2.status_code == 200
        r2_data = rev2.json()
        assert r2_data["requeued_in_session"] is False
        assert r2_data["cards_remaining"] == 0

        # 3. Complete session
        comp_res = await client.post(f"/api/flashcards/sessions/{session_id}/complete", headers=auth_headers)
        assert comp_res.status_code == 200
        comp_data = comp_res.json()
        assert comp_data["cards_reviewed"] == 2
        assert comp_data["correct_count"] == 1
        assert comp_data["lapse_count"] == 1
        assert comp_data["accuracy_percentage"] == 50.0
        assert comp_data["duration_seconds"] >= 0

    async def test_session_rejects_foreign_tenant_session(self, client: AsyncClient, auth_headers: dict):
        """A user cannot submit reviews to a session owned by another user."""
        db = app.state.db
        foreign_session_id = "sess_foreign_9999"
        await db.flashcard_sessions.insert_one({
            "session_id": foreign_session_id,
            "deck_id": "deck_foreign",
            "user_id": "other_malicious_user",
            "card_ids_queue": ["card_123"],
            "is_completed": False,
        })

        res = await client.post(
            f"/api/flashcards/sessions/{foreign_session_id}/review",
            json={"card_id": "card_123", "rating": ReviewRating.GOOD},
            headers=auth_headers,
        )
        assert res.status_code == 404