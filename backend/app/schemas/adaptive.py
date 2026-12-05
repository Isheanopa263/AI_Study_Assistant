"""
Pydantic schemas for adaptive difficulty, learner mastery tracking,
and memory-informed pedagogical scaffolding.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict


class MasteryLevel(str, Enum):
    """Categorical student mastery stages."""
    NOVICE = "novice"
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"
    EXPERT = "expert"


class DifficultyTier(str, Enum):
    """Scaffolding tiers matching the prompt compiler."""
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class SignalType(str, Enum):
    """Types of observed learning signals."""
    QUIZ_SUCCESS = "quiz_success"
    QUIZ_FAILURE = "quiz_failure"
    COMPLEX_QUERY = "complex_query"
    SHALLOW_QUERY = "shallow_query"
    CONFUSION_DETECTED = "confusion_detected"
    CONCEPT_CLARIFIED = "concept_clarified"


class ComprehensionSignal(BaseModel):
    """Inbound observation of student comprehension."""
    topic: str = Field(..., min_length=1, max_length=100, description="Target subject or topic area")
    signal_type: SignalType = Field(..., description="Observed event type")
    custom_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Optional explicit score override")
    context_note: Optional[str] = Field(None, max_length=255, description="Brief note on observed behavior")


class TopicMastery(BaseModel):
    """Mastery record for an individual topic."""
    topic: str
    mastery_score: float = Field(..., ge=0.0, le=1.0, description="Continuous score between 0.0 and 1.0")
    tier: DifficultyTier = Field(..., description="Mapped difficulty tier")
    interaction_count: int = Field(default=0, ge=0)
    last_evaluated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(from_attributes=True)


class UserMasteryProfile(BaseModel):
    """Comprehensive mastery profile for a learner across all topics."""
    user_id: str
    global_mastery_score: float = Field(default=0.2, ge=0.0, le=1.0)
    global_tier: DifficultyTier = Field(default=DifficultyTier.BEGINNER)
    topics: Dict[str, TopicMastery] = Field(default_factory=dict)
    total_signals_evaluated: int = Field(default=0, ge=0)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(from_attributes=True)


class AdaptiveContextRequest(BaseModel):
    """Request payload to derive dynamic scaffolding context."""
    topic: Optional[str] = Field(None, description="Target topic of interest")
    query_text: Optional[str] = Field(None, description="Current message text for real-time complexity analysis")


class AdaptiveContextResponse(BaseModel):
    """Recommended scaffolding parameters for the prompt engine."""
    topic: str
    recommended_tier: DifficultyTier
    mastery_score: float
    scaffolding_instruction: str
    rationale: str