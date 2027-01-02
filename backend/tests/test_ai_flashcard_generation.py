"""
Integration tests for AI Flashcard Generation pipeline.
Validates grounded chunk extraction, Gemini Flash JSON parsing,
database persistence, and multi-tenant security boundaries.
"""

import json
from unittest.mock import AsyncMock, MagicMock
import pytest
from httpx import AsyncClient

from app.api.flashcards import get_ai_service, get_vector_store_service
from app.main import app

MOCK_GEMINI_CARDS_JSON = json.dumps({
    "cards": [
        {
            "front": "What is the Raft consensus algorithm designed to achieve?",
            "back": "Fault-tolerant state machine replication across a distributed cluster.",
            "hints": ["It manages log replication.", "Think of leader elections."]
        },
        {
            "front": "What happens in Raft when a follower's election timer expires?",
            "back": "It transitions to candidate state, increments its term, and initiates a leader election.",
            "hints": ["It stops waiting for heartbeats."]
        }
    ]
})


@pytest.fixture
def mock_ai_service():
    """Mock AIService returning valid structured flashcard JSON."""
    service = MagicMock()
    service.chat = AsyncMock(return_value={"answer": MOCK_GEMINI_CARDS_JSON})
    model_mock = AsyncMock()
    content_mock = MagicMock()
    content_mock.text = MOCK_GEMINI_CARDS_JSON
    model_mock.generate_content.return_value = content_mock
    service.client.models = model_mock
    service.client.aio.models = model_mock
    return service


@pytest.fixture
def mock_vector_store():
    """Mock VectorStoreService returning verified document chunks."""
    store = MagicMock()
    store.get_document_chunks.return_value = [
        {
            "chunk_index": 0,
            "text": "Raft is a consensus algorithm for managing replicated logs. It elects a leader to manage log entries.",
        },
        {
            "chunk_index": 1,
            "text": "Followers transition to candidate state if election timeout expires without heartbeats from leader.",
        },
    ]
    return store


@pytest.mark.asyncio
class TestAIFlashcardGenerationAPI:
    """Test suite for POST /api/flashcards/generate."""

    async def test_generate_flashcards_success(
        self, client: AsyncClient, auth_headers: dict, mock_ai_service, mock_vector_store
    ):
        """Generates cards from document chunks, inserts them, and updates deck metrics."""
        app.dependency_overrides[get_ai_service] = lambda: mock_ai_service
        app.dependency_overrides[get_vector_store_service] = lambda: mock_vector_store

        try:
            # 1. Create a target deck
            deck_res = await client.post(
                "/api/flashcards/decks",
                json={"title": "Raft Protocol Deck", "subject": "Systems"},
                headers=auth_headers,
            )
            assert deck_res.status_code == 201
            deck_id = deck_res.json()["deck_id"]

            # 2. Insert dummy document into DB using test database from app.state.db
            db = app.state.db
            doc_id = "doc_test_raft_01"
            await db.documents.insert_one({
                "document_id": doc_id,
                "user_id": "stub-user-id",
                "title": "Raft Consensus Paper",
                "status": "ready",
            })

            # 3. Request card generation
            gen_payload = {
                "deck_id": deck_id,
                "document_id": doc_id,
                "max_cards": 2,
                "focus_topic": "Leader Elections",
            }
            res = await client.post("/api/flashcards/generate", json=gen_payload, headers=auth_headers)
            assert res.status_code == 201
            data = res.json()
            assert data["deck_id"] == deck_id
            assert data["generated_count"] == 2
            assert len(data["cards"]) == 2

            # Check card properties
            first_card = data["cards"][0]
            assert "What is the Raft" in first_card["front"]
            assert len(first_card["hints"]) == 2
            assert first_card["interval_days"] == 0
            assert first_card["repetitions"] == 0

            # 4. Check that parent deck updated
            deck_check = (await client.get(f"/api/flashcards/decks/{deck_id}", headers=auth_headers)).json()
            assert deck_check["card_count"] == 2
            assert deck_check["due_count"] == 2  # New cards are due immediately
            assert doc_id in deck_check["document_ids"]
        finally:
            app.dependency_overrides.clear()

    async def test_generate_flashcards_rejects_foreign_tenant_document(
        self, client: AsyncClient, auth_headers: dict, mock_ai_service, mock_vector_store
    ):
        """Aborts with HTTP 404 if the requested document belongs to another user."""
        app.dependency_overrides[get_ai_service] = lambda: mock_ai_service
        app.dependency_overrides[get_vector_store_service] = lambda: mock_vector_store

        try:
            deck_res = await client.post(
                "/api/flashcards/decks",
                json={"title": "Security Isolation Deck"},
                headers=auth_headers,
            )
            deck_id = deck_res.json()["deck_id"]

            db = app.state.db
            # Insert document owned by foreign user
            await db.documents.insert_one({
                "document_id": "doc_foreign_user_999",
                "user_id": "other_malicious_user",
                "title": "Private Notes",
            })

            gen_payload = {
                "deck_id": deck_id,
                "document_id": "doc_foreign_user_999",
                "max_cards": 5,
            }
            res = await client.post("/api/flashcards/generate", json=gen_payload, headers=auth_headers)
            assert res.status_code == 404
        finally:
            app.dependency_overrides.clear()