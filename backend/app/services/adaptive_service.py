"""
Adaptive difficulty engine managing learner mastery profiles,
heuristic query analysis, and Zone of Proximal Development (ZPD) scaffolding.
"""
import re
from datetime import datetime, timezone
from typing import Dict, Optional, Tuple

from app.core.logging import get_logger
from app.schemas.adaptive import (
    AdaptiveContextResponse,
    ComprehensionSignal,
    DifficultyTier,
    SignalType,
    TopicMastery,
    UserMasteryProfile,
)

logger = get_logger(__name__)


class AdaptiveService:
    """
    Maintains user mastery states, processes comprehension signals via EMA,
    and produces dynamic pedagogical scaffolding rules.
    """

    DEFAULT_SMOOTHING_ALPHA = 0.25
    DEFAULT_INITIAL_SCORE = 0.20

    # Signal mapping to raw target scores
    SIGNAL_WEIGHTS: Dict[SignalType, float] = {
        SignalType.QUIZ_SUCCESS: 1.0,
        SignalType.QUIZ_FAILURE: 0.05,
        SignalType.COMPLEX_QUERY: 0.85,
        SignalType.SHALLOW_QUERY: 0.35,
        SignalType.CONFUSION_DETECTED: 0.15,
        SignalType.CONCEPT_CLARIFIED: 0.70,
    }

    # Complexity keyword patterns
    ADVANCED_PATTERNS = [
        r"\bderive\b",
        r"\bproof\b",
        r"\basymptotic\b",
        r"\btime complexity\b",
        r"\bspace complexity\b",
        r"\bconcurrency\b",
        r"\bunder the hood\b",
        r"\balgorithmic\b",
        r"\btradeoffs?\b",
        r"\binternal implementation\b",
    ]

    SHALLOW_PATTERNS = [
        r"^what is\b",
        r"^who is\b",
        r"^define\b",
        r"^explain in simple terms\b",
        r"^summary\b",
        r"^tldr\b",
        r"^give me an overview\b",
    ]

    def __init__(self, alpha: float = DEFAULT_SMOOTHING_ALPHA) -> None:
        self.alpha = alpha
        # In-memory storage for learner profiles (keyed by user_id)
        self._profiles: Dict[str, UserMasteryProfile] = {}

    def get_or_create_profile(self, user_id: str) -> UserMasteryProfile:
        """Fetch existing mastery profile or initialize a new default profile."""
        if user_id not in self._profiles:
            self._profiles[user_id] = UserMasteryProfile(
                user_id=user_id,
                global_mastery_score=self.DEFAULT_INITIAL_SCORE,
                global_tier=DifficultyTier.BEGINNER,
                topics={},
                total_signals_evaluated=0,
                updated_at=datetime.now(timezone.utc),
            )
        return self._profiles[user_id]

    def score_to_tier(self, score: float) -> DifficultyTier:
        """Map continuous mastery score [0.0, 1.0] to DifficultyTier."""
        if score < 0.40:
            return DifficultyTier.BEGINNER
        elif score < 0.75:
            return DifficultyTier.INTERMEDIATE
        return DifficultyTier.ADVANCED

    def analyze_query_complexity(self, query_text: str) -> Tuple[float, SignalType]:
        """
        Analyze linguistic patterns and structural depth of user input.
        Returns estimated score signal and categorized SignalType.
        """
        cleaned = query_text.strip().lower()
        if not cleaned:
            return 0.30, SignalType.SHALLOW_QUERY

        # Check for advanced technical terminology
        for pattern in self.ADVANCED_PATTERNS:
            if re.search(pattern, cleaned):
                return 0.85, SignalType.COMPLEX_QUERY

        # Check for introductory / shallow inquiry formats
        for pattern in self.SHALLOW_PATTERNS:
            if re.search(pattern, cleaned):
                return 0.30, SignalType.SHALLOW_QUERY

        # Length and vocabulary heuristic
        words = cleaned.split()
        if len(words) > 30:
            return 0.70, SignalType.COMPLEX_QUERY
        elif len(words) < 5:
            return 0.35, SignalType.SHALLOW_QUERY

        return 0.50, SignalType.CONCEPT_CLARIFIED

    def evaluate_signal(
        self, user_id: str, signal: ComprehensionSignal
    ) -> TopicMastery:
        """
        Update learner topic mastery using Exponential Moving Average (EMA).
        """
        profile = self.get_or_create_profile(user_id)
        topic_key = signal.topic.strip().lower()

        # Determine target signal score
        target_score = (
            signal.custom_score
            if signal.custom_score is not None
            else self.SIGNAL_WEIGHTS.get(signal.signal_type, 0.50)
        )

        existing_topic = profile.topics.get(topic_key)
        if existing_topic is None:
            # First observation for this topic
            new_score = (1 - self.alpha) * self.DEFAULT_INITIAL_SCORE + self.alpha * target_score
            interaction_count = 1
        else:
            new_score = (1 - self.alpha) * existing_topic.mastery_score + self.alpha * target_score
            interaction_count = existing_topic.interaction_count + 1

        new_score = round(max(0.0, min(1.0, new_score)), 4)
        new_tier = self.score_to_tier(new_score)

        updated_mastery = TopicMastery(
            topic=topic_key,
            mastery_score=new_score,
            tier=new_tier,
            interaction_count=interaction_count,
            last_evaluated_at=datetime.now(timezone.utc),
        )

        # Update profile records
        profile.topics[topic_key] = updated_mastery
        profile.total_signals_evaluated += 1

        # Recompute global mastery score as weighted average across topics
        all_scores = [t.mastery_score for t in profile.topics.values()]
        if all_scores:
            profile.global_mastery_score = round(sum(all_scores) / len(all_scores), 4)
            profile.global_tier = self.score_to_tier(profile.global_mastery_score)

        profile.updated_at = datetime.now(timezone.utc)

        logger.info(
            f"AdaptiveService: user '{user_id}' topic '{topic_key}' updated to score {new_score} ({new_tier.value})"
        )
        return updated_mastery

    def generate_scaffolding_instruction(
        self, tier: DifficultyTier, topic: str, score: float
    ) -> str:
        """
        Construct concrete pedagogical instructions for the LLM system prompt.
        """
        if tier == DifficultyTier.BEGINNER:
            return (
                f"The student is a beginner in '{topic}' (Mastery: {score:.2f}). "
                "Use intuitive real-world metaphors, simple step-by-step breakdowns, "
                "and concrete visual examples. Avoid unexplained jargon and verify understanding frequently."
            )
        elif tier == DifficultyTier.INTERMEDIATE:
            return (
                f"The student has intermediate understanding of '{topic}' (Mastery: {score:.2f}). "
                "Use standard technical terminology, provide structured code/conceptual frameworks, "
                "and explain structural tradeoffs without oversimplifying."
            )
        else:
            return (
                f"The student has advanced mastery in '{topic}' (Mastery: {score:.2f}). "
                "Deliver rigorous theoretical explanations, algorithmic complexity analysis (Big-O), "
                "low-level implementation mechanics, and challenging edge-case considerations."
            )

    def get_adaptive_context(
        self,
        user_id: str,
        topic: Optional[str] = None,
        query_text: Optional[str] = None,
    ) -> AdaptiveContextResponse:
        """
        Derive dynamic scaffolding parameters and recommended difficulty tier.
        """
        profile = self.get_or_create_profile(user_id)
        effective_topic = topic.strip().lower() if topic else "general"

        # Check existing topic mastery
        if effective_topic in profile.topics:
            topic_mastery = profile.topics[effective_topic]
            current_score = topic_mastery.mastery_score
            current_tier = topic_mastery.tier
            rationale = (
                f"Derived from historical topic mastery ({topic_mastery.interaction_count} interactions)."
            )
        else:
            # Fall back to global profile mastery
            current_score = profile.global_mastery_score
            current_tier = profile.global_tier
            rationale = "Derived from learner's global performance baseline."

        # Real-time query adjustment if query text is provided
        if query_text:
            query_score, signal_type = self.analyze_query_complexity(query_text)
            # Blend real-time query complexity with historical score
            blended_score = round(0.7 * current_score + 0.3 * query_score, 4)
            current_tier = self.score_to_tier(blended_score)
            current_score = blended_score
            rationale += f" Adjusted with real-time query signal '{signal_type.value}'."

        scaffolding_instruction = self.generate_scaffolding_instruction(
            current_tier, effective_topic, current_score
        )

        return AdaptiveContextResponse(
            topic=effective_topic,
            recommended_tier=current_tier,
            mastery_score=current_score,
            scaffolding_instruction=scaffolding_instruction,
            rationale=rationale,
        )

    def reset_profile(self, user_id: str) -> UserMasteryProfile:
        """Reset learner profile back to default."""
        self._profiles[user_id] = UserMasteryProfile(
            user_id=user_id,
            global_mastery_score=self.DEFAULT_INITIAL_SCORE,
            global_tier=DifficultyTier.BEGINNER,
            topics={},
            total_signals_evaluated=0,
            updated_at=datetime.now(timezone.utc),
        )
        return self._profiles[user_id]


# Global singleton instance
adaptive_service = AdaptiveService()