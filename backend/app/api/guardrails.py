import logging
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.schemas.guardrails import (
    GuardrailCheckRequest,
    GuardrailCheckResponse,
    ProtectedChatRequest,
    ProtectedChatResponse,
)
from app.services.guardrail_service import GuardrailService

logger = logging.getLogger("study_assistant.api.guardrails")

router = APIRouter(prefix="/api/guardrails", tags=["Guardrails"])

_guardrail_service_instance: GuardrailService | None = None


def get_guardrail_service() -> GuardrailService:
    global _guardrail_service_instance
    if _guardrail_service_instance is None:
        _guardrail_service_instance = GuardrailService()
    return _guardrail_service_instance


@router.post(
    "/check",
    response_model=GuardrailCheckResponse,
    summary="Evaluate input text for prompt injections, system leaks, and malicious content"
)
async def check_input(
    request: GuardrailCheckRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: GuardrailService = Depends(get_guardrail_service),
) -> GuardrailCheckResponse:
    try:
        return service.evaluate_input(request.message)
    except Exception as e:
        logger.error(f"Error evaluating guardrails: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Guardrail evaluation failed: {str(e)}"
        )


@router.post(
    "/chat",
    response_model=ProtectedChatResponse,
    summary="Execute chat through the guardrail security barrier"
)
async def protected_chat(
    request: ProtectedChatRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: GuardrailService = Depends(get_guardrail_service),
) -> ProtectedChatResponse:
    try:
        history_dicts = [m.model_dump() for m in request.conversation_history]
        return await service.protected_chat(
            message=request.message,
            conversation_history=history_dicts,
            persona=request.persona,
            difficulty=request.difficulty,
            subject=request.subject,
        )
    except Exception as e:
        logger.error(f"Error in protected chat: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Protected chat failed: {str(e)}"
        )