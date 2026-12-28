"""
Pydantic schemas and domain models for Flashcards and Decks.
Supports SuperMemo-2 (SM-2) Spaced Repetition algorithms and multi-tenant persistence.
"""

from datetime import datetime, timezone
from enum import IntEnum
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict


class ReviewRating(IntEnum):
    """
    Standard SuperMemo-2 (SM-2) quality score grading scale.
    1 = Again (Complete blackout / Total memory lapse)
    2 = Hard (Incorrect recall / Significant difficulty)
    3 = Pass (Correct recall with serious effort / hesitation)
    4 = Good (Correct recall after reasonable consideration)
    5 = Easy (Flawless, instantaneous recall)
    """
    AGAIN = 1
    HARD = 2
    PASS = 3
    GOOD = 4
    EASY = 5


# ==========================================
# Flashcard Item Schemas
# ==========================================

class FlashcardBase(BaseModel):
    """Base attributes for an individual flashcard."""
    front: str = Field(..., min_length=1, max_length=1000, description="Front prompt/question of the card")
    back: str = Field(..., min_length=1, max_length=3000, description="Back answer/explanation of the card")
    hints: Optional[List[str]] = Field(default_factory=list, description="Optional progressive hints")


class FlashcardCreate(FlashcardBase):
    """Payload to create a new flashcard within a deck."""
    deck_id: str = Field(..., description="Parent deck identifier")


class FlashcardUpdate(BaseModel):
    """Payload to update an existing flashcard."""
    front: Optional[str] = Field(None, min_length=1, max_length=1000)
    back: Optional[str] = Field(None, min_length=1, max_length=3000)
    hints: Optional[List[str]] = None


class FlashcardInDB(FlashcardBase):
    """Flashcard representation stored in MongoDB with SM-2 state fields."""
    id: str = Field(..., alias="_id", description="Unique flashcard ID")
    card_id: str = Field(..., description="Public card UUID")
    deck_id: str = Field(..., description="Parent deck ID")
    user_id: str = Field(..., description="Owner user ID")
    
    # SM-2 Spaced Repetition State
    ease_factor: float = Field(default=2.5, ge=1.3, description="SM-2 Ease Factor (minimum 1.3)")
    interval_days: int = Field(default=0, ge=0, description="Current scheduled interval in days")
    repetitions: int = Field(default=0, ge=0, description="Consecutive successful repetitions")
    next_review: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="Scheduled review timestamp in UTC"
    )
    last_review: Optional[datetime] = Field(None, description="Previous review timestamp in UTC")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(
        populate_by_name=True,
        json_encoders={datetime: lambda v: v.isoformat()}
    )


class FlashcardResponse(BaseModel):
    """Public API response for a single flashcard."""
    id: str
    card_id: str
    deck_id: str
    user_id: str
    front: str
    back: str
    hints: List[str] = Field(default_factory=list)
    ease_factor: float
    interval_days: int
    repetitions: int
    next_review: datetime
    last_review: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True,
        json_encoders={datetime: lambda v: v.isoformat()}
    )


# ==========================================
# Flashcard Deck Schemas
# ==========================================

class DeckBase(BaseModel):
    """Base attributes for a study flashcard deck."""
    title: str = Field(..., min_length=1, max_length=120, description="Title of the deck")
    description: Optional[str] = Field(None, max_length=500, description="Optional deck description")
    subject: str = Field(default="General", max_length=50, description="Subject taxonomy category")
    document_ids: List[str] = Field(default_factory=list, description="Associated document IDs for AI grounding")


class DeckCreate(DeckBase):
    """Payload to create a new flashcard deck."""
    pass


class DeckUpdate(BaseModel):
    """Payload to update an existing flashcard deck."""
    title: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=500)
    subject: Optional[str] = Field(None, max_length=50)
    document_ids: Optional[List[str]] = None


class DeckInDB(DeckBase):
    """Deck representation stored in MongoDB."""
    id: str = Field(..., alias="_id", description="Unique deck ID")
    deck_id: str = Field(..., description="Public deck UUID")
    user_id: str = Field(..., description="Owner user ID")
    card_count: int = Field(default=0, ge=0)
    due_count: int = Field(default=0, ge=0)
    mastery_percentage: float = Field(default=0.0, ge=0.0, le=100.0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(
        populate_by_name=True,
        json_encoders={datetime: lambda v: v.isoformat()}
    )


class DeckResponse(BaseModel):
    """Public API response for a flashcard deck summary."""
    id: str
    deck_id: str
    user_id: str
    title: str
    description: Optional[str] = None
    subject: str
    document_ids: List[str] = Field(default_factory=list)
    card_count: int
    due_count: int
    mastery_percentage: float
    created_at: datetime

    model_config = ConfigDict(
        from_attributes=True,
        json_encoders={datetime: lambda v: v.isoformat()}
    )


class DeckDetailResponse(DeckResponse):
    """Detailed deck response containing all nested flashcard items."""
    cards: List[FlashcardResponse] = Field(default_factory=list)


# ==========================================
# Review & SM-2 Payloads
# ==========================================

class SM2ReviewRequest(BaseModel):
    """Payload submitted when grading a flashcard."""
    rating: ReviewRating = Field(..., description="Student rating from 1 (Again) to 5 (Easy)")
    time_spent_seconds: Optional[int] = Field(default=0, ge=0, description="Time spent reviewing in seconds")


class SM2ReviewResponse(BaseModel):
    """Response returned after calculating the updated SM-2 review parameters."""
    card_id: str
    rating: ReviewRating
    ease_factor: float
    interval_days: int
    repetitions: int
    next_review: datetime
    message: str

    model_config = ConfigDict(
        json_encoders={datetime: lambda v: v.isoformat()}
    )


# ==========================================
# AI Generation Schemas
# ==========================================

class AIGenerateCardsRequest(BaseModel):
    """Payload to trigger AI flashcard generation from linked document vault chunks."""
    deck_id: str = Field(..., description="Target deck identifier")
    document_id: str = Field(..., description="Source document ID to extract cards from")
    max_cards: int = Field(default=10, ge=1, le=30, description="Maximum number of cards to generate")
    focus_topic: Optional[str] = Field(None, max_length=200, description="Optional topic focus")


class AIGenerateCardsResponse(BaseModel):
    """Response returned upon successful AI flashcard generation."""
    deck_id: str
    generated_count: int
    cards: List[FlashcardResponse]
    message: str
    
# ==========================================
# Study Session & Queue Schemas (Phase 5, Lesson 4)
# ==========================================

class StudyQueueResponse(BaseModel):
    """Assembled study queue for a deck session."""
    deck_id: str
    total_due: int
    overdue_count: int
    new_count: int
    queue: List[FlashcardResponse]


class StudySessionStartRequest(BaseModel):
    """Payload to initiate an active study session."""
    max_new_cards: Optional[int] = Field(default=20, ge=0, le=100, description="Max new unstudied cards to include")
    max_review_cards: Optional[int] = Field(default=50, ge=1, le=200, description="Max review cards to include")


class StudySessionResponse(BaseModel):
    """Active study session status."""
    session_id: str
    deck_id: str
    user_id: str
    total_cards: int
    cards_remaining: int
    cards_reviewed: int
    correct_count: int
    lapse_count: int
    is_completed: bool
    started_at: datetime
    completed_at: Optional[datetime] = None
    queue: List[FlashcardResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class SessionReviewRequest(BaseModel):
    """Payload submitted when reviewing a card within an active session."""
    card_id: str = Field(..., description="Public UUID of the card reviewed")
    rating: ReviewRating = Field(..., description="SM-2 rating from 1 to 5")
    time_spent_seconds: Optional[int] = Field(default=0, ge=0, description="Time spent reviewing this card")


class SessionReviewResponse(BaseModel):
    """Response returned after submitting a review inside an active session."""
    session_id: str
    card_id: str
    rating: ReviewRating
    ease_factor: float
    interval_days: int
    repetitions: int
    next_review: datetime
    requeued_in_session: bool
    cards_remaining: int
    message: str

    model_config = ConfigDict(from_attributes=True)


class SessionCompleteResponse(BaseModel):
    """Summary metrics returned upon completing a study session."""
    session_id: str
    deck_id: str
    total_cards: int
    cards_reviewed: int
    correct_count: int
    lapse_count: int
    accuracy_percentage: float
    duration_seconds: int
    completed_at: datetime
    message: str

    model_config = ConfigDict(from_attributes=True)
    
    
# ==========================================
# Study Session & Queue Schemas (Phase 5, Lesson 4)
# ==========================================

class StudyQueueResponse(BaseModel):
    """Assembled study queue for a deck session."""
    deck_id: str
    total_due: int
    overdue_count: int
    new_count: int
    queue: List[FlashcardResponse]


class StudySessionStartRequest(BaseModel):
    """Payload to initiate an active study session."""
    max_new_cards: Optional[int] = Field(default=20, ge=0, le=100, description="Max new unstudied cards to include")
    max_review_cards: Optional[int] = Field(default=50, ge=1, le=200, description="Max review cards to include")


class StudySessionResponse(BaseModel):
    """Active study session status."""
    session_id: str
    deck_id: str
    user_id: str
    total_cards: int
    cards_remaining: int
    cards_reviewed: int
    correct_count: int
    lapse_count: int
    is_completed: bool
    started_at: datetime
    completed_at: Optional[datetime] = None
    queue: List[FlashcardResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class SessionReviewRequest(BaseModel):
    """Payload submitted when reviewing a card within an active session."""
    card_id: str = Field(..., description="Public UUID of the card reviewed")
    rating: ReviewRating = Field(..., description="SM-2 rating from 1 to 5")
    time_spent_seconds: Optional[int] = Field(default=0, ge=0, description="Time spent reviewing this card")


class SessionReviewResponse(BaseModel):
    """Response returned after submitting a review inside an active session."""
    session_id: str
    card_id: str
    rating: ReviewRating
    ease_factor: float
    interval_days: int
    repetitions: int
    next_review: datetime
    requeued_in_session: bool
    cards_remaining: int
    message: str

    model_config = ConfigDict(from_attributes=True)


class SessionCompleteResponse(BaseModel):
    """Summary metrics returned upon completing a study session."""
    session_id: str
    deck_id: str
    total_cards: int
    cards_reviewed: int
    correct_count: int
    lapse_count: int
    accuracy_percentage: float
    duration_seconds: int
    completed_at: datetime
    message: str

    model_config = ConfigDict(from_attributes=True)