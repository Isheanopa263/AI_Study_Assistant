"""
Pydantic schemas for document chunking, recursive text splitting,
sliding-window overlap, and chunk metadata tracking.
"""
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ChunkingStrategy(str, Enum):
    """Supported chunking strategies."""
    RECURSIVE = "recursive"
    PARAGRAPH = "paragraph"
    FIXED_SIZE = "fixed_size"


class ChunkMetadata(BaseModel):
    """Metadata attached to an individual document chunk."""
    document_id: str = Field(default="", description="ID of source document if associated")
    chunk_index: int = Field(..., ge=0, description="Zero-based index of chunk within document")
    total_chunks: int = Field(..., ge=1, description="Total number of chunks produced")
    start_char: int = Field(default=0, ge=0, description="Start character offset in original text")
    end_char: int = Field(default=0, ge=0, description="End character offset in original text")
    estimated_tokens: int = Field(default=0, ge=0, description="Estimated token count")
    extra: Dict[str, Any] = Field(default_factory=dict, description="Arbitrary custom metadata")

    model_config = ConfigDict(from_attributes=True)


class DocumentChunk(BaseModel):
    """Represents a standalone text chunk ready for vector embedding."""
    chunk_id: str = Field(..., description="Unique identifier for chunk (e.g. doc_123_chunk_0)")
    text: str = Field(..., min_length=1, description="Sanitized chunk text content")
    metadata: ChunkMetadata = Field(..., description="Associated chunk metadata")

    model_config = ConfigDict(from_attributes=True)


class ChunkTextRequest(BaseModel):
    """Request payload to split raw text."""
    text: str = Field(..., min_length=1, description="Raw text to split into chunks")
    chunk_size: int = Field(default=800, ge=50, le=4000, description="Target chunk character size")
    chunk_overlap: int = Field(default=150, ge=0, le=1000, description="Character overlap between chunks")
    strategy: ChunkingStrategy = Field(default=ChunkingStrategy.RECURSIVE)
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Optional metadata to attach")


class ChunkDocumentRequest(BaseModel):
    """Request payload to chunk a specific document."""
    document_id: str = Field(..., min_length=1, description="Document ID")
    text: str = Field(..., min_length=1, description="Document text content")
    chunk_size: int = Field(default=800, ge=50, le=4000)
    chunk_overlap: int = Field(default=150, ge=0, le=1000)
    strategy: ChunkingStrategy = Field(default=ChunkingStrategy.RECURSIVE)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ChunkResponse(BaseModel):
    """Response payload containing generated chunks and summary metrics."""
    chunks: List[DocumentChunk]
    total_chunks: int
    total_characters: int
    total_estimated_tokens: int
    chunk_size: int
    chunk_overlap: int