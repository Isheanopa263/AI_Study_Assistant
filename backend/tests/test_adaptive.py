"""
Unit and integration tests for adaptive difficulty tracking,
EMA mastery updates, query heuristics, and adaptive API endpoints.
"""
import pytest
from httpx import AsyncClient

from app.schemas.adaptive import (
    ComprehensionSignal,
    DifficultyTier,
    SignalType,
)
from app.services.adaptive_service import AdaptiveService, adaptive_service


# ---------------------------------------------------------
# Unit Tests
# ---------------------------------------------------------

def test_query_complexity_analyzer():
    """Verify linguistic heuristic classification of shallow vs complex queries."""
    service = AdaptiveService()

    # Complex queries
    score1, sig1 = service.analyze_query_complexity("Can you derive the asymptotic time complexity of MergeSort?")
    assert sig1 == SignalType.COMPLEX_QUERY
    assert score1 >= 0.70

    score2, sig2 = service.analyze_query_complexity("Explain concurrency tradeoffs under the hood in Python GIL.")
    assert sig2 == SignalType.COMPLEX_QUERY
    assert score2 >= 0.70

    # Shallow queries
    score3, sig3 = service.analyze_query_complexity("what is an array?")
    assert sig3 == SignalType.SHALLOW_QUERY
    assert score3 <= 0.40

    score4, sig4 = service.analyze_query_complexity("summary")
    assert sig4 == SignalType.SHALLOW_QUERY
    assert score4 <= 0.40


def test_score_to_tier_mapping():
    """Verify continuous score mapping to DifficultyTier thresholds."""
    service = AdaptiveService()

    assert service.score_to_tier(0.10) == DifficultyTier.BEGINNER
    assert service.score_to_tier(0.39) == DifficultyTier.BEGINNER
    assert service.score_to_tier(0.40) == DifficultyTier.INTERMEDIATE
    assert service.score_to_tier(0.74) == DifficultyTier.INTERMEDIATE
    assert service.score_to_tier(0.75) == DifficultyTier.ADVANCED
    assert service.score_to_tier(0.99) == DifficultyTier.ADVANCED


def test_ema_mastery_progression():
    """Verify that consecutive positive signals elevate mastery score."""
    service = AdaptiveService(alpha=0.30)
    user_id = "test_learner_1"

    # Step 1: Initial state
    profile = service.get_or_create_profile(user_id)
    assert profile.global_tier == DifficultyTier.BEGINNER

    # Step 2: Signal 1 (Quiz success)
    mastery1 = service.evaluate_signal(
        user_id,
        ComprehensionSignal(topic="Recursion", signal_type=SignalType.QUIZ_SUCCESS),
    )
    assert mastery1.mastery_score > service.DEFAULT_INITIAL_SCORE
    assert mastery1.interaction_count == 1

    # Step 3: Signal 2 (Second quiz success)
    mastery2 = service.evaluate_signal(
        user_id,
        ComprehensionSignal(topic="Recursion", signal_type=SignalType.QUIZ_SUCCESS),
    )
    assert mastery2.mastery_score > mastery1.mastery_score
    assert mastery2.interaction_count == 2

    # Step 4: Signal 3 (Quiz failure decreases score)
    mastery3 = service.evaluate_signal(
        user_id,
        ComprehensionSignal(topic="Recursion", signal_type=SignalType.QUIZ_FAILURE),
    )
    assert mastery3.mastery_score < mastery2.mastery_score


def test_scaffolding_instruction_generation():
    """Verify scaffolding instructions reflect appropriate pedagogical constraints."""
    service = AdaptiveService()

    beginner_prompt = service.generate_scaffolding_instruction(
        DifficultyTier.BEGINNER, "Binary Trees", 0.25
    )
    assert "beginner" in beginner_prompt.lower()
    assert "real-world metaphors" in beginner_prompt

    advanced_prompt = service.generate_scaffolding_instruction(
        DifficultyTier.ADVANCED, "Binary Trees", 0.88
    )
    assert "advanced" in advanced_prompt.lower()
    assert "algorithmic complexity analysis" in advanced_prompt


# ---------------------------------------------------------
# Integration / API Tests
# ---------------------------------------------------------


@pytest.mark.asyncio
async def test_get_mastery_profile_endpoint(client: AsyncClient, auth_headers: dict):
    """Ensure authenticated user can fetch their mastery profile."""
    response = await client.get("/api/adaptive/profile", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "user_id" in data
    assert "global_tier" in data
    assert "topics" in data


@pytest.mark.asyncio
async def test_record_signal_and_context_flow(client: AsyncClient, auth_headers: dict):
    """Verify recording a signal updates topic mastery and impacts context recommendations."""
    # 1. Send quiz success signal for Dynamic Programming
    signal_payload = {
        "topic": "Dynamic Programming",
        "signal_type": "quiz_success",
        "custom_score": 0.95,
        "context_note": "Aced the knapsack quiz",
    }
    sig_resp = await client.post(
        "/api/adaptive/signal", json=signal_payload, headers=auth_headers
    )
    assert sig_resp.status_code == 200
    sig_data = sig_resp.json()
    assert sig_data["topic"] == "dynamic programming"
    assert sig_data["mastery_score"] > 0.30

    # 2. Request adaptive context for Dynamic Programming
    context_payload = {
        "topic": "Dynamic Programming",
        "query_text": "Can we derive the memoization recurrence relation for the knapsack problem?",
    }
    ctx_resp = await client.post(
        "/api/adaptive/context", json=context_payload, headers=auth_headers
    )
    assert ctx_resp.status_code == 200
    ctx_data = ctx_resp.json()
    assert ctx_data["topic"] == "dynamic programming"
    assert ctx_data["recommended_tier"] in ["intermediate", "advanced"]
    assert "scaffolding_instruction" in ctx_data
    assert len(ctx_data["scaffolding_instruction"]) > 20


@pytest.mark.asyncio
async def test_adaptive_reset_endpoint(client: AsyncClient, auth_headers: dict):
    """Verify resetting profile clears topic records."""
    # 1. Submit signal
    await client.post(
        "/api/adaptive/signal",
        json={"topic": "Calculus", "signal_type": "quiz_success"},
        headers=auth_headers,
    )

    # 2. Reset profile
    reset_resp = await client.post("/api/adaptive/reset", headers=auth_headers)
    assert reset_resp.status_code == 200
    reset_data = reset_resp.json()
    assert len(reset_data["topics"]) == 0
    assert reset_data["global_tier"] == "beginner"


@pytest.mark.asyncio
async def test_unauthenticated_adaptive_access(client: AsyncClient):
    """Verify unauthenticated requests are rejected."""
    response = await client.get("/api/adaptive/profile")
    assert response.status_code == 401