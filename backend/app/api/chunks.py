"""
API Router for document chunking, text splitting, and token metric inspection.
"""
from typing import Any, Dict
from fastapi import APIRouter, Depends, status

from app.core.dependencies import get_current_user
from app.schemas.chunk import (
    ChunkDocumentRequest,
    ChunkResponse,
    ChunkTextRequest,
)
from app.services.chunking_service import chunking_service

router = APIRouter(prefix="/api/chunks", tags=["Chunking"])


@router.post(
    "/split",
    response_model=ChunkResponse,
    status_code=status.HTTP_200_OK,
    summary="Split raw text into chunks",
    description="Recursively split raw text with configurable chunk size and sliding overlap.",
)
async def split_raw_text(
    payload: ChunkTextRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> ChunkResponse:
    return chunking_service.process_chunk_request(
        text=payload.text,
        document_id="",
        chunk_size=payload.chunk_size,
        chunk_overlap=payload.chunk_overlap,
        strategy=payload.strategy,
        metadata=payload.metadata,
    )


@router.post(
    "/document",
    response_model=ChunkResponse,
    status_code=status.HTTP_200_OK,
    summary="Chunk document with metadata",
    description="Split document text into indexed chunks linked to a document ID with character offsets.",
)
async def chunk_document_payload(
    payload: ChunkDocumentRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> ChunkResponse:
    return chunking_service.process_chunk_request(
        text=payload.text,
        document_id=payload.document_id,
        chunk_size=payload.chunk_size,
        chunk_overlap=payload.chunk_overlap,
        strategy=payload.strategy,
        metadata=payload.metadata,
    )