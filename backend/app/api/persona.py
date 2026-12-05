import logging
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.schemas.persona import (
    CompilePromptRequest,
    CompilePromptResponse,
    PersonaChatRequest,
    PersonaChatResponse,
    PersonaDefinition,
    PersonaType,
)
from app.services.prompt_service import PromptService

logger = logging.getLogger("study_assistant.api.persona")

router = APIRouter(prefix="/api/personas", tags=["Personas"])

_prompt_service_instance: PromptService | None = None


def get_prompt_service() -> PromptService:
    global _prompt_service_instance
    if _prompt_service_instance is None:
        _prompt_service_instance = PromptService()
    return _prompt_service_instance


@router.get(
    "",
    response_model=List[PersonaDefinition],
    summary="List all available tutoring personas"
)
async def list_personas(
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: PromptService = Depends(get_prompt_service),
) -> List[PersonaDefinition]:
    return service.get_catalog()


@router.get(
    "/{persona_type}",
    response_model=PersonaDefinition,
    summary="Get details for a specific tutoring persona"
)
async def get_persona(
    persona_type: PersonaType,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: PromptService = Depends(get_prompt_service),
) -> PersonaDefinition:
    try:
        return service.get_persona(persona_type)
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Persona '{persona_type}' not found."
        )


@router.post(
    "/compile",
    response_model=CompilePromptResponse,
    summary="Preview the compiled system prompt for given persona parameters"
)
async def compile_prompt(
    request: CompilePromptRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: PromptService = Depends(get_prompt_service),
) -> CompilePromptResponse:
    compiled = service.compile_system_prompt(
        persona=request.persona,
        difficulty=request.difficulty,
        subject=request.subject,
        custom_instructions=request.custom_instructions
    )
    return CompilePromptResponse(
        persona=request.persona,
        difficulty=request.difficulty,
        subject=request.subject or "General Studies",
        compiled_system_prompt=compiled
    )


@router.post(
    "/chat",
    response_model=PersonaChatResponse,
    summary="Chat directly with an adaptive tutoring persona"
)
async def chat_with_persona(
    request: PersonaChatRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    service: PromptService = Depends(get_prompt_service),
) -> PersonaChatResponse:
    try:
        history_dicts = [m.model_dump() for m in request.conversation_history]
        result = await service.chat_with_persona(
            message=request.message,
            conversation_history=history_dicts,
            persona=request.persona,
            difficulty=request.difficulty,
            subject=request.subject,
            custom_instructions=request.custom_instructions
        )
        return PersonaChatResponse(**result)
    except Exception as e:
        logger.error(f"Error in persona chat: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Persona chat failed: {str(e)}"
        )