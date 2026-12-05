"""
Pydantic schemas for the document ingestion pipeline, background indexing tasks,
and vector store synchronization.
"""
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, Optional
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.base import MongoModel, ObjectIdStr


class IndexingStatus(str, Enum):
    """Lifecycle stages for document ingestion and indexing."""
    PENDING = "pending"
    PROCESSING = "processing"
    INDEXED = "indexed"
    FAILED = "failed"


class IndexDocumentRequest(BaseModel):
    """Configuration options when triggering vector indexing."""
    collection_name: Optional[str] = Field(
        None,
        description="Target vector collection name. Defaults to 'user_{user_id}_documents'"
    )
    chunk_size: int = Field(default=800, ge=50, le=4000, description="Target character size per chunk")
    chunk_overlap: int = Field(default=150, ge=0, le=1000, description="Character overlap between chunks")
    extra_metadata: Dict[str, Any] = Field(default_factory=dict, description="Custom metadata to attach to chunks")


class DocumentIndexResponse(BaseModel):
    """Response returned upon completion of document indexing."""
    document_id: str
    collection_name: str
    chunk_count: int
    total_tokens: int
    status: IndexingStatus
    indexed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(from_attributes=True)


class BackgroundIndexTaskResponse(BaseModel):
    """Response returned when document indexing is queued in background."""
    message: str
    document_id: str
    status: IndexingStatus
    task_queued_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class IngestUploadResponse(MongoModel):
    """Response returned when a document is uploaded and indexed in one step."""
    document_id: ObjectIdStr = Field(alias="id")
    user_id: str
    title: str
    file_type: str
    file_size: int
    chunk_count: int
    collection_name: str
    status: IndexingStatus
    created_at: datetime