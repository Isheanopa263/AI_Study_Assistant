import logging
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user
from app.api.vector_store import get_embeddings_service, get_vector_store_service
from app.schemas.rag import RAGQueryRequest, RAGQueryResponse
from app.services.ai_service import AIService
from app.services.embedding_service import EmbeddingService
from app.services.rag_service import RAGService
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger("study_assistant.api.rag")

router = APIRouter(prefix="/api/rag", tags=["RAG"])

_ai_service_instance: AIService | None = None


def get_ai_service() -> AIService:
    global _ai_service_instance
    if _ai_service_instance is None:
        _ai_service_instance = AIService()
    return _ai_service_instance


def get_rag_service(
    vector_service: VectorStoreService = Depends(get_vector_store_service),
    embeddings_service: EmbeddingService = Depends(get_embeddings_service),
    ai_service: AIService = Depends(get_ai_service),
) -> RAGService:
    return RAGService(
        vector_store_service=vector_service,
        embeddings_service=embeddings_service,
        ai_service=ai_service,
    )


@router.post(
    "/query",
    response_model=RAGQueryResponse,
    status_code=status.HTTP_200_OK,
    summary="Ask a question grounded in study material collections using RAG"
)
async def query_rag(
    request: RAGQueryRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    rag_service: RAGService = Depends(get_rag_service),
) -> RAGQueryResponse:
    try:
        return await rag_service.answer_query(
            collection_name=request.collection_name,
            query=request.query,
            top_k=request.top_k,
            min_score=request.min_score,
            filter_metadata=request.filter_metadata,
            strict_mode=request.strict_mode,
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Collection '{request.collection_name}' not found",
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        logger.error(f"Error in RAG query processing: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process RAG query: {str(e)}",
        )