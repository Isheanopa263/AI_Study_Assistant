"""
FastAPI Router for Flashcards and Study Decks.
Provides endpoints for deck CRUD, manual card management, due card retrieval,
and SuperMemo-2 (SM-2) spaced repetition review submission.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.dependencies import get_current_user
from app.schemas.flashcards import (
    DeckCreate,
    DeckDetailResponse,
    DeckResponse,
    DeckUpdate,
    FlashcardCreate,
    FlashcardResponse,
    FlashcardUpdate,
    ReviewRating,
    SM2ReviewRequest,
    SM2ReviewResponse,
    AIGenerateCardsRequest,
    AIGenerateCardsResponse,
)
from app.services.ai_flashcard_service import AIFlashcardService
from app.services.vector_store_service import VectorStoreService
from app.services.flashcard_service import FlashcardService
from app.core.database import get_db




router = APIRouter(prefix="/api/flashcards", tags=["flashcards"])


def get_flashcard_service(db=Depends(get_db)) -> FlashcardService:
    """Dependency provider for FlashcardService."""
    return FlashcardService(db)


async def get_optional_user_id(current_user=Depends(get_current_user)) -> str:
    """Extracts user ID from current authenticated user, defaulting to guest."""
    if hasattr(current_user, "id"):
        return str(current_user.id)
    if isinstance(current_user, dict):
        return str(current_user.get("id") or current_user.get("user_id") or "guest_user")
    return "guest_user"


# =============================================================================
# Deck Endpoints
# =============================================================================

@router.post(
    "/decks",
    response_model=DeckResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new flashcard deck",
)
async def create_deck(
    deck_in: DeckCreate,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Creates a new study deck for the active or guest user."""
    return await service.create_deck(user_id=user_id, deck_in=deck_in)


@router.get(
    "/decks",
    response_model=List[DeckResponse],
    status_code=status.HTTP_200_OK,
    summary="List all flashcard decks",
)
async def list_decks(
    subject: Optional[str] = Query(None, description="Filter decks by subject taxonomy"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Retrieves all flashcard decks owned by the active user."""
    decks, _ = await service.get_decks(user_id=user_id, skip=skip, limit=limit, subject=subject)
    return decks


@router.get(
    "/decks/{deck_id}",
    response_model=DeckDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Get deck details with cards",
)
async def get_deck(
    deck_id: str,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Retrieves a single deck along with all its nested flashcard items."""
    deck = await service.get_deck_by_id(user_id=user_id, deck_id=deck_id)
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")

    cards = await service.get_cards_by_deck(user_id=user_id, deck_id=deck_id)
    deck["cards"] = cards
    return deck


@router.put(
    "/decks/{deck_id}",
    response_model=DeckResponse,
    status_code=status.HTTP_200_OK,
    summary="Update deck metadata",
)
async def update_deck(
    deck_id: str,
    deck_update: DeckUpdate,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Updates title, description, or subject taxonomy for a deck."""
    deck = await service.update_deck(user_id=user_id, deck_id=deck_id, deck_update=deck_update)
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    return deck


@router.delete(
    "/decks/{deck_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a deck and cascade delete all cards",
)
async def delete_deck(
    deck_id: str,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Deletes a deck and permanently removes all contained flashcard items."""
    deleted = await service.delete_deck(user_id=user_id, deck_id=deck_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    return None


# =============================================================================
# Flashcard Item Endpoints
# =============================================================================

@router.post(
    "/decks/{deck_id}/cards",
    response_model=FlashcardResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a card to a deck",
)
async def create_card(
    deck_id: str,
    card_in: FlashcardCreate,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Adds a new flashcard to the specified deck."""
    card_in.deck_id = deck_id
    card = await service.create_card(user_id=user_id, card_in=card_in)
    if not card:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target deck not found")
    return card


@router.get(
    "/decks/{deck_id}/cards",
    response_model=List[FlashcardResponse],
    status_code=status.HTTP_200_OK,
    summary="List all cards in a deck",
)
async def list_cards_in_deck(
    deck_id: str,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Retrieves all flashcards in a deck."""
    deck = await service.get_deck_by_id(user_id=user_id, deck_id=deck_id)
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    return await service.get_cards_by_deck(user_id=user_id, deck_id=deck_id)


@router.get(
    "/decks/{deck_id}/due",
    response_model=List[FlashcardResponse],
    status_code=status.HTTP_200_OK,
    summary="Get cards currently due for review in a deck",
)
async def get_due_cards_in_deck(
    deck_id: str,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Retrieves cards currently due for study in a specific deck."""
    deck = await service.get_deck_by_id(user_id=user_id, deck_id=deck_id)
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    return await service.get_due_cards(user_id=user_id, deck_id=deck_id)


@router.put(
    "/cards/{card_id}",
    response_model=FlashcardResponse,
    status_code=status.HTTP_200_OK,
    summary="Update card content",
)
async def update_card(
    card_id: str,
    card_update: FlashcardUpdate,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Updates the front prompt, back answer, or hints of a flashcard."""
    card = await service.update_card(user_id=user_id, card_id=card_id, card_update=card_update)
    if not card:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")
    return card


@router.delete(
    "/cards/{card_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a single flashcard",
)
async def delete_card(
    card_id: str,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """Deletes an individual flashcard and synchronizes parent deck mastery."""
    deleted = await service.delete_card(user_id=user_id, card_id=card_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")
    return None


# =============================================================================
# SM-2 Review Submission Endpoint
# =============================================================================

@router.post(
    "/cards/{card_id}/review",
    response_model=SM2ReviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Grade a flashcard review and update SM-2 schedule",
)
async def review_card(
    card_id: str,
    review_in: SM2ReviewRequest,
    user_id: str = Depends(get_optional_user_id),
    service: FlashcardService = Depends(get_flashcard_service),
):
    """
    Submits a student's recall rating for a card. Computes updated interval and ease factor
    via SuperMemo-2 and schedules the next review timestamp.
    """
    card = await service.record_review(
        user_id=user_id, card_id=card_id, rating=review_in.rating
    )
    if not card:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Card not found")

    messages = {
        ReviewRating.AGAIN: "Lapse recorded. Card scheduled for review tomorrow.",
        ReviewRating.HARD: "Challenging recall. Card interval set to 1 day.",
        ReviewRating.PASS: "Passing recall. Ease factor slightly reduced.",
        ReviewRating.GOOD: "Successful recall. Interval scaled successfully.",
        ReviewRating.EASY: "Flawless recall! Ease factor bonus granted.",
    }

    return SM2ReviewResponse(
        card_id=card["card_id"],
        rating=review_in.rating,
        ease_factor=card["ease_factor"],
        interval_days=card["interval_days"],
        repetitions=card["repetitions"],
        next_review=card["next_review"],
        message=messages.get(review_in.rating, "Review recorded successfully."),
    )


def get_vector_store_service() -> VectorStoreService:
    """Dependency provider for VectorStoreService."""
    return VectorStoreService()


def get_ai_service():
    """Dependency provider for AIService."""
    from app.services.ai_service import AIService
    return AIService()


def get_ai_flashcard_service(
    db=Depends(get_db),
    ai_service=Depends(get_ai_service),
    vector_store=Depends(get_vector_store_service),
) -> AIFlashcardService:
    """Dependency provider for AIFlashcardService."""
    return AIFlashcardService(db=db, ai_service=ai_service, vector_store=vector_store)


# =============================================================================
# AI Flashcard Generation Endpoint
# =============================================================================

@router.post(
    "/generate",
    response_model=AIGenerateCardsResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate grounded flashcards from a document using Gemini Flash",
)
async def generate_flashcards(
    request: AIGenerateCardsRequest,
    user_id: str = Depends(get_optional_user_id),
    ai_flashcard_service: AIFlashcardService = Depends(get_ai_flashcard_service),
):
    """
    Distills text chunks from a verified document in the student's study vault
    into atomic Q&A flashcards with hints and adds them to the target deck.
    """
    try:
        return await ai_flashcard_service.generate_cards_from_document(
            user_id=user_id, request=request
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Flashcard generation failed: {str(e)}",
        )