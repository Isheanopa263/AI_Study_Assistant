"""
Vector Embeddings API Router.
Provides endpoints for single and batch vector generation,
as well as real-time semantic similarity scoring.
"""

import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.schemas.embeddings import (
    BatchEmbeddingRequest,
    BatchEmbeddingResponse,
    EmbeddingTaskType,
    SimilarityRequest,
    SimilarityResponse,
    SingleEmbeddingRequest,
    SingleEmbeddingResponse,
    VectorData,
)
from app.services.embedding_service import EmbeddingService

logger = logging.getLogger("study_assistant.api.embeddings")

router = APIRouter(prefix="/api/embeddings", tags=["Embeddings"])


def get_embedding_service() -> EmbeddingService:
    """FastAPI dependency providing the EmbeddingService (overrideable in tests)."""
    return EmbeddingService()


@router.post(
    "/generate",
    response_model=SingleEmbeddingResponse,
    status_code=status.HTTP_200_OK,
)
async def generate_single_embedding(
    request: SingleEmbeddingRequest,
    current_user: dict = Depends(get_current_user),
    service: EmbeddingService = Depends(get_embedding_service),
):
    """
    Generate a 768-dimensional semantic vector embedding for a single text string.
    """
    try:
        vector = await service.generate_embedding(
            text=request.text,
            task_type=request.task_type,
            title=request.title,
            output_dimensionality=request.output_dimensionality or 768,
        )

        return SingleEmbeddingResponse(
            embedding=VectorData(
                values=vector,
                dimension=len(vector),
            ),
            model="text-embedding-004",
        )
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Failed to generate embedding: %s", str(exc), exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Vector embedding generation failed: {str(exc)}",
        )


@router.post(
    "/batch",
    response_model=BatchEmbeddingResponse,
    status_code=status.HTTP_200_OK,
)
async def generate_batch_embeddings(
    request: BatchEmbeddingRequest,
    current_user: dict = Depends(get_current_user),
    service: EmbeddingService = Depends(get_embedding_service),
):
    """
    Generate embedding vectors for a list of text chunks in a single request.
    """
    try:
        vectors = await service.generate_batch_embeddings(
            texts=request.texts,
            task_type=request.task_type,
            output_dimensionality=request.output_dimensionality or 768,
        )

        vector_items = [
            VectorData(values=vec, dimension=len(vec)) for vec in vectors
        ]

        return BatchEmbeddingResponse(
            embeddings=vector_items,
            total_embeddings=len(vector_items),
            model="text-embedding-004",
        )
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Failed to generate batch embeddings: %s", str(exc), exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Batch embedding generation failed: {str(exc)}",
        )


@router.post(
    "/similarity",
    response_model=SimilarityResponse,
    status_code=status.HTTP_200_OK,
)
async def compute_similarity(
    request: SimilarityRequest,
    current_user: dict = Depends(get_current_user),
    service: EmbeddingService = Depends(get_embedding_service),
):
    """
    Compute cosine similarity between two texts or two numerical vectors.
    """
    try:
        vec_a = request.vector_a
        vec_b = request.vector_b

        # If raw text strings were supplied instead of vectors, generate embeddings first
        if vec_a is None and request.text_a:
            vec_a = await service.generate_embedding(
                text=request.text_a,
                task_type=EmbeddingTaskType.SEMANTIC_SIMILARITY,
            )
        if vec_b is None and request.text_b:
            vec_b = await service.generate_embedding(
                text=request.text_b,
                task_type=EmbeddingTaskType.SEMANTIC_SIMILARITY,
            )

        if vec_a is None or vec_b is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide either (text_a and text_b) or (vector_a and vector_b).",
            )

        similarity_score = service.cosine_similarity(vec_a, vec_b)
        # Consider texts a semantic match if similarity is at least 0.80
        is_match = similarity_score >= 0.80

        return SimilarityResponse(
            cosine_similarity=round(similarity_score, 4),
            semantic_match=is_match,
        )
    except ValueError as val_err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(val_err),
        )
    except Exception as exc:
        logger.error("Similarity calculation failed: %s", str(exc), exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Similarity calculation failed: {str(exc)}",
        )