"""
SuperMemo-2 (SM-2) Spaced Repetition Algorithmic Engine.
Provides deterministic, side-effect-free calculations for memory scheduling,
interval adjustment, ease factor updates, and deck mastery aggregation.
"""

from datetime import datetime, timedelta, timezone
from typing import Dict, List, Tuple
from app.schemas.flashcards import ReviewRating


# SM-2 Mathematical Constants
MINIMUM_EASE_FACTOR: float = 1.3
DEFAULT_EASE_FACTOR: float = 2.5
FIRST_INTERVAL_DAYS: int = 1
SECOND_INTERVAL_DAYS: int = 6


def calculate_sm2_review(
    current_ease_factor: float,
    current_interval_days: int,
    current_repetitions: int,
    rating: int,
    review_time: datetime = None,
) -> Tuple[float, int, int, datetime]:
    """
    Calculates the next SM-2 spaced repetition state based on the user's review rating.

    Args:
        current_ease_factor: The card's current Ease Factor (EF >= 1.3).
        current_interval_days: The card's current scheduled interval in days.
        current_repetitions: The card's current count of consecutive successful reviews.
        rating: The quality grade (1 = Again, 2 = Hard, 3 = Pass, 4 = Good, 5 = Easy).
        review_time: Optional datetime of the review (defaults to UTC now).

    Returns:
        Tuple containing:
            - new_ease_factor (float rounded to 2 decimal places, >= 1.3)
            - new_interval_days (int >= 1)
            - new_repetitions (int >= 0)
            - next_review_datetime (datetime in UTC)
    """
    if review_time is None:
        review_time = datetime.now(timezone.utc)
    elif review_time.tzinfo is None:
        review_time = review_time.replace(tzinfo=timezone.utc)

    # Coerce rating into valid boundary
    q = max(1, min(5, int(rating)))
    ef = max(MINIMUM_EASE_FACTOR, float(current_ease_factor))

    # ----------------------------------------------------
    # 1. Update Ease Factor (EF')
    # Formula: EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    # ----------------------------------------------------
    delta_ef = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)
    new_ef = round(max(MINIMUM_EASE_FACTOR, ef + delta_ef), 2)

    # ----------------------------------------------------
    # 2. Update Repetitions & Interval (I)
    # If rating < 3: Failure/Lapse -> Reset repetitions and interval
    # If rating >= 3: Success -> Advance repetitions and scale interval
    # ----------------------------------------------------
    if q < 3:
        # Lapse (Again / Hard-fail)
        new_repetitions = 0
        new_interval = FIRST_INTERVAL_DAYS
    else:
        # Successful recall
        if current_repetitions == 0:
            new_interval = FIRST_INTERVAL_DAYS
        elif current_repetitions == 1:
            new_interval = SECOND_INTERVAL_DAYS
        else:
            # Scaled interval using the new Ease Factor
            new_interval = max(1, round(current_interval_days * new_ef))
        
        new_repetitions = current_repetitions + 1

    # ----------------------------------------------------
    # 3. Compute Next Review Timestamp
    # ----------------------------------------------------
    next_review = review_time + timedelta(days=new_interval)

    return new_ef, new_interval, new_repetitions, next_review


def is_card_due(next_review: datetime, current_time: datetime = None) -> bool:
    """
    Determines if a flashcard is currently due for review.

    Args:
        next_review: The scheduled review timestamp.
        current_time: The reference current timestamp (defaults to UTC now).

    Returns:
        True if the card is due, False otherwise.
    """
    if current_time is None:
        current_time = datetime.now(timezone.utc)
    elif current_time.tzinfo is None:
        current_time = current_time.replace(tzinfo=timezone.utc)

    if next_review.tzinfo is None:
        next_review = next_review.replace(tzinfo=timezone.utc)

    return next_review <= current_time


def calculate_deck_mastery(cards: List[Dict]) -> Tuple[int, int, float]:
    """
    Aggregates mastery statistics and due count across a list of flashcards.

    Criteria for "Mastered":
        - repetitions >= 3 AND ease_factor >= 2.0 (or interval_days >= 21)

    Args:
        cards: List of dictionary representations of Flashcard items.

    Returns:
        Tuple containing:
            - total_count (int)
            - due_count (int)
            - mastery_percentage (float rounded to 1 decimal place, 0.0 - 100.0)
    """
    total_count = len(cards)
    if total_count == 0:
        return 0, 0, 0.0

    now = datetime.now(timezone.utc)
    due_count = 0
    mastered_count = 0

    for card in cards:
        next_rev = card.get("next_review")
        if isinstance(next_rev, str):
            try:
                next_rev = datetime.fromisoformat(next_rev.replace("Z", "+00:00"))
            except ValueError:
                next_rev = now
        elif isinstance(next_rev, datetime) and next_rev.tzinfo is None:
            next_rev = next_rev.replace(tzinfo=timezone.utc)

        if next_rev is None or next_rev <= now:
            due_count += 1

        reps = card.get("repetitions", 0)
        ef = card.get("ease_factor", DEFAULT_EASE_FACTOR)
        interval = card.get("interval_days", 0)

        # Mastery evaluation
        if (reps >= 3 and ef >= 2.0) or interval >= 21:
            mastered_count += 1

    mastery_percentage = round((mastered_count / total_count) * 100.0, 1)
    return total_count, due_count, mastery_percentage