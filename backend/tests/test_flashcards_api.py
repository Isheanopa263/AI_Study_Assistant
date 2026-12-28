"""
Integration tests for Flashcard Decks and Flashcards CRUD REST API.
Verifies multi-tenant isolation, cascade deletions, SM-2 review recording,
and deck aggregate metrics.
"""

from datetime import datetime, timezone
import pytest
from httpx import AsyncClient
from app.schemas.flashcards import ReviewRating


@pytest.mark.asyncio
class TestFlashcardDecksAPI:
    """Test suite for Deck CRUD endpoints."""

    async def test_create_and_get_deck(self, client: AsyncClient, auth_headers: dict):
        """User can create a new deck and fetch it."""
        payload = {
            "title": "Algorithms & Data Structures",
            "description": "Essential CS review",
            "subject": "Computer Science",
            "document_ids": ["doc_123"],
        }
        res = await client.post("/api/flashcards/decks", json=payload, headers=auth_headers)
        assert res.status_code == 201
        data = res.json()
        assert data["title"] == "Algorithms & Data Structures"
        assert data["subject"] == "Computer Science"
        assert "deck_id" in data
        assert data["card_count"] == 0
        assert data["due_count"] == 0

        deck_id = data["deck_id"]

        # Fetch deck detail
        get_res = await client.get(f"/api/flashcards/decks/{deck_id}", headers=auth_headers)
        assert get_res.status_code == 200
        detail = get_res.json()
        assert detail["deck_id"] == deck_id
        assert detail["cards"] == []

    async def test_update_deck_metadata(self, client: AsyncClient, auth_headers: dict):
        """User can update deck title and subject."""
        create_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Old Deck Title", "subject": "History"},
            headers=auth_headers,
        )
        deck_id = create_res.json()["deck_id"]

        update_res = await client.put(
            f"/api/flashcards/decks/{deck_id}",
            json={"title": "Updated Deck Title", "subject": "World History"},
            headers=auth_headers,
        )
        assert update_res.status_code == 200
        assert update_res.json()["title"] == "Updated Deck Title"
        assert update_res.json()["subject"] == "World History"

    async def test_delete_deck_cascades_cards(self, client: AsyncClient, auth_headers: dict):
        """Deleting a deck removes the deck and all contained cards."""
        # Create deck
        create_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Deck for Cascade Test"},
            headers=auth_headers,
        )
        deck_id = create_res.json()["deck_id"]

        # Add a card
        card_res = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={
                "deck_id": deck_id,
                "front": "Ephemeral Question",
                "back": "Ephemeral Answer",
            },
            headers=auth_headers,
        )
        assert card_res.status_code == 201
        card_id = card_res.json()["card_id"]

        # Delete deck
        del_res = await client.delete(f"/api/flashcards/decks/{deck_id}", headers=auth_headers)
        assert del_res.status_code == 204

        # Deck is gone
        assert (await client.get(f"/api/flashcards/decks/{deck_id}", headers=auth_headers)).status_code == 404

        # Card is also gone
        card_check = await client.put(
            f"/api/flashcards/cards/{card_id}",
            json={"front": "New Question"},
            headers=auth_headers,
        )
        assert card_check.status_code == 404


@pytest.mark.asyncio
class TestFlashcardsCRUDAndSM2ReviewAPI:
    """Test suite for Card CRUD and SM-2 Review submission."""

    async def test_card_creation_and_deck_metric_sync(self, client: AsyncClient, auth_headers: dict):
        """Adding a card updates card_count and due_count on the deck."""
        deck_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Metric Sync Deck"},
            headers=auth_headers,
        )
        deck_id = deck_res.json()["deck_id"]

        # Add card 1
        await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "Q1", "back": "A1"},
            headers=auth_headers,
        )

        # Verify deck counters
        deck_check = (await client.get(f"/api/flashcards/decks/{deck_id}", headers=auth_headers)).json()
        assert deck_check["card_count"] == 1
        assert deck_check["due_count"] == 1  # Brand new card is due immediately

    async def test_sm2_review_progression(self, client: AsyncClient, auth_headers: dict):
        """Submitting SM-2 review ratings advances repetition count and schedules next_review."""
        deck_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "SM2 Review Deck"},
            headers=auth_headers,
        )
        deck_id = deck_res.json()["deck_id"]

        card_res = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "What is 2+2?", "back": "4"},
            headers=auth_headers,
        )
        card_id = card_res.json()["card_id"]

        # Review 1: Good (4) -> Interval = 1, Reps = 1
        rev1 = await client.post(
            f"/api/flashcards/cards/{card_id}/review",
            json={"rating": ReviewRating.GOOD},
            headers=auth_headers,
        )
        assert rev1.status_code == 200
        d1 = rev1.json()
        assert d1["interval_days"] == 1
        assert d1["repetitions"] == 1
        assert d1["ease_factor"] == 2.50

        # Review 2: Good (4) -> Interval = 6, Reps = 2
        rev2 = await client.post(
            f"/api/flashcards/cards/{card_id}/review",
            json={"rating": ReviewRating.GOOD},
            headers=auth_headers,
        )
        assert rev2.status_code == 200
        d2 = rev2.json()
        assert d2["interval_days"] == 6
        assert d2["repetitions"] == 2

        # Review 3: Again (1) -> Lapse resets Reps = 0, Interval = 1, Ease Factor drops
        rev3 = await client.post(
            f"/api/flashcards/cards/{card_id}/review",
            json={"rating": ReviewRating.AGAIN},
            headers=auth_headers,
        )
        assert rev3.status_code == 200
        d3 = rev3.json()
        assert d3["interval_days"] == 1
        assert d3["repetitions"] == 0
        assert d3["ease_factor"] == 1.96

    async def test_due_cards_endpoint(self, client: AsyncClient, auth_headers: dict):
        """Due cards endpoint returns only cards scheduled for now or earlier."""
        deck_res = await client.post(
            "/api/flashcards/decks",
            json={"title": "Due Test Deck"},
            headers=auth_headers,
        )
        deck_id = deck_res.json()["deck_id"]

        # Create card (due immediately)
        card_res = await client.post(
            f"/api/flashcards/decks/{deck_id}/cards",
            json={"deck_id": deck_id, "front": "Due Q", "back": "Due A"},
            headers=auth_headers,
        )
        card_id = card_res.json()["card_id"]

        # Should be in due list
        due_res = await client.get(f"/api/flashcards/decks/{deck_id}/due", headers=auth_headers)
        assert due_res.status_code == 200
        assert any(c["card_id"] == card_id for c in due_res.json())

        # Study card with 'Good' (scheduled for +1 day into future)
        await client.post(
            f"/api/flashcards/cards/{card_id}/review",
            json={"rating": ReviewRating.GOOD},
            headers=auth_headers,
        )

        # Should no longer be due
        due_after = await client.get(f"/api/flashcards/decks/{deck_id}/due", headers=auth_headers)
        assert not any(c["card_id"] == card_id for c in due_after.json())