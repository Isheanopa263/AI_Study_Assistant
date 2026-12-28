"""
Unit tests for the SuperMemo-2 (SM-2) Spaced Repetition Engine and domain schemas.
Validates state transitions, interval calculations, ease factor boundaries, and deck mastery aggregation.
"""

from datetime import datetime, timedelta, timezone
import pytest
from app.schemas.flashcards import ReviewRating, FlashcardInDB, DeckInDB
from app.services.sm2_service import (
    calculate_sm2_review,
    calculate_deck_mastery,
    is_card_due,
    MINIMUM_EASE_FACTOR,
    DEFAULT_EASE_FACTOR,
)


class TestSM2Calculations:
    """Tests for the pure SM-2 mathematical calculations."""

    def test_first_review_good_rating(self):
        """Reviewing a brand new card with 'Good' (4) sets interval to 1 day and repetitions to 1."""
        now = datetime(2025, 3, 1, 12, 0, 0, tzinfo=timezone.utc)
        ef, interval, reps, next_rev = calculate_sm2_review(
            current_ease_factor=DEFAULT_EASE_FACTOR,
            current_interval_days=0,
            current_repetitions=0,
            rating=ReviewRating.GOOD,
            review_time=now,
        )

        assert ef == 2.50
        assert interval == 1
        assert reps == 1
        assert next_rev == now + timedelta(days=1)

    def test_second_review_good_rating(self):
        """Reviewing a card with 1 previous successful rep sets interval to 6 days."""
        now = datetime(2025, 3, 1, 12, 0, 0, tzinfo=timezone.utc)
        ef, interval, reps, next_rev = calculate_sm2_review(
            current_ease_factor=2.50,
            current_interval_days=1,
            current_repetitions=1,
            rating=ReviewRating.GOOD,
            review_time=now,
        )

        assert ef == 2.50
        assert interval == 6
        assert reps == 2
        assert next_rev == now + timedelta(days=6)

    def test_third_review_good_rating_scaling(self):
        """Reviewing a card with 2 successful reps scales interval by ease factor (6 * 2.5 = 15)."""
        now = datetime(2025, 3, 1, 12, 0, 0, tzinfo=timezone.utc)
        ef, interval, reps, next_rev = calculate_sm2_review(
            current_ease_factor=2.50,
            current_interval_days=6,
            current_repetitions=2,
            rating=ReviewRating.GOOD,
            review_time=now,
        )

        assert ef == 2.50
        assert interval == 15  # round(6 * 2.5) = 15
        assert reps == 3
        assert next_rev == now + timedelta(days=15)

    def test_easy_rating_increases_ease_factor(self):
        """Rating 'Easy' (5) increases ease factor by +0.10."""
        ef, interval, reps, _ = calculate_sm2_review(
            current_ease_factor=2.50,
            current_interval_days=6,
            current_repetitions=2,
            rating=ReviewRating.EASY,
        )

        assert ef == 2.60
        assert interval == 16  # round(6 * 2.6) = 16
        assert reps == 3

    def test_hard_rating_decreases_ease_factor(self):
        """Rating 'Pass' (3) decreases ease factor by -0.14."""
        ef, interval, reps, _ = calculate_sm2_review(
            current_ease_factor=2.50,
            current_interval_days=6,
            current_repetitions=2,
            rating=ReviewRating.PASS,
        )

        assert ef == 2.36
        assert interval == 14  # round(6 * 2.36) = 14
        assert reps == 3

    def test_again_rating_resets_repetitions_and_interval(self):
        """Rating 'Again' (1) causes a lapse: interval becomes 1, reps reset to 0, EF drops by -0.54."""
        ef, interval, reps, _ = calculate_sm2_review(
            current_ease_factor=2.50,
            current_interval_days=15,
            current_repetitions=3,
            rating=ReviewRating.AGAIN,
        )

        assert ef == 1.96  # 2.50 - 0.54 = 1.96
        assert interval == 1
        assert reps == 0

    def test_ease_factor_cannot_drop_below_floor(self):
        """Repeated failures clamp ease factor at the minimum floor of 1.30."""
        ef = 1.40
        for _ in range(5):
            ef, interval, reps, _ = calculate_sm2_review(
                current_ease_factor=ef,
                current_interval_days=1,
                current_repetitions=0,
                rating=ReviewRating.AGAIN,
            )
        assert ef == MINIMUM_EASE_FACTOR
        assert interval == 1
        assert reps == 0


class TestCardDueAndDeckMastery:
    """Tests for due date calculations and aggregate deck mastery."""

    def test_is_card_due_logic(self):
        now = datetime(2025, 3, 1, 12, 0, 0, tzinfo=timezone.utc)
        past = now - timedelta(hours=1)
        future = now + timedelta(hours=1)

        assert is_card_due(past, current_time=now) is True
        assert is_card_due(now, current_time=now) is True
        assert is_card_due(future, current_time=now) is False

    def test_calculate_deck_mastery_empty(self):
        total, due, pct = calculate_deck_mastery([])
        assert total == 0
        assert due == 0
        assert pct == 0.0

    def test_calculate_deck_mastery_aggregation(self):
        now = datetime.now(timezone.utc)
        cards = [
            # Mastered card (reps >= 3, EF >= 2.0), not due
            {
                "repetitions": 3,
                "ease_factor": 2.5,
                "interval_days": 15,
                "next_review": now + timedelta(days=5),
            },
            # Mastered card (interval >= 21), due
            {
                "repetitions": 2,
                "ease_factor": 1.9,
                "interval_days": 21,
                "next_review": now - timedelta(days=1),
            },
            # Non-mastered card (reps = 1), due
            {
                "repetitions": 1,
                "ease_factor": 2.5,
                "interval_days": 1,
                "next_review": now - timedelta(hours=2),
            },
            # Non-mastered card (reps = 0), not due
            {
                "repetitions": 0,
                "ease_factor": 2.5,
                "interval_days": 1,
                "next_review": now + timedelta(days=1),
            },
        ]

        total, due, pct = calculate_deck_mastery(cards)
        assert total == 4
        assert due == 2
        assert pct == 50.0  # 2 of 4 mastered = 50.0%