"""
API Router for adaptive difficulty tracking and dynamic pedagogical context.
"""
from typing import Any, Dict
from fastapi import APIRouter, Depends, status

from app.core.dependencies import get_current_user
from app.schemas.adaptive import (
    AdaptiveContextRequest,
    AdaptiveContextResponse,
    ComprehensionSignal,
    TopicMastery,
    UserMasteryProfile,
)
from app.services.adaptive_service import adaptive_service

router = APIRouter(prefix="/api/adaptive", tags=["Adaptive Learning"])


def _extract_user_id(user: Any) -> str:
    """Helper to safely extract user ID whether user is a dict or object."""
    if isinstance(user, dict):
        return str(user.get("_id") or user.get("id", ""))
    return str(getattr(user, "id", getattr(user, "_id", "")))


@router.get(
    "/profile",
    response_model=UserMasteryProfile,
    summary="Get user mastery profile",
    description="Retrieve the current authenticated user's mastery levels and topic records.",
)
async def get_mastery_profile(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> UserMasteryProfile:
    user_id = _extract_user_id(current_user)
    return adaptive_service.get_or_create_profile(user_id)


@router.post(
    "/signal",
    response_model=TopicMastery,
    status_code=status.HTTP_200_OK,
    summary="Record learning comprehension signal",
    description="Record an observed comprehension signal (e.g., quiz result, complex query) and update mastery score.",
)
async def record_comprehension_signal(
    payload: ComprehensionSignal,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> TopicMastery:
    user_id = _extract_user_id(current_user)
    return adaptive_service.evaluate_signal(user_id=user_id, signal=payload)


@router.post(
    "/context",
    response_model=AdaptiveContextResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate dynamic adaptive context",
    description="Calculate recommended difficulty tier and scaffolding instructions for a topic or query.",
)
async def get_adaptive_context(
    payload: AdaptiveContextRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> AdaptiveContextResponse:
    user_id = _extract_user_id(current_user)
    return adaptive_service.get_adaptive_context(
        user_id=user_id,
        topic=payload.topic,
        query_text=payload.query_text,
    )


@router.post(
    "/reset",
    response_model=UserMasteryProfile,
    status_code=status.HTTP_200_OK,
    summary="Reset learner mastery profile",
    description="Clear topic mastery history and reset learner profile back to default baseline.",
)
async def reset_mastery_profile(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> UserMasteryProfile:
    user_id = _extract_user_id(current_user)
    return adaptive_service.reset_profile(user_id)