from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


class VectorDocumentChunk(BaseModel):
    id: str = Field(..., description="Unique identifier for the chunk")
    text: str = Field(..., min_length=1, description="Raw textual content of the chunk")
    embedding: Optional[List[float]] = Field(
        default=None,
        description="768-dimensional float embedding array. If omitted, it will be automatically computed."
    )
    metadata: Dict[str, Any] = Field(
        default_factory=dict,
        description="Arbitrary structured metadata (e.g. document_id, page_number, topic, author)"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "id": "chunk_001",
                "text": "Gradient Descent is a first-order iterative optimization algorithm.",
                "embedding": None,
                "metadata": {
                    "document_id": "doc_cs101_ch4",
                    "page": 12,
                    "topic": "Optimization"
                }
            }
        }
    )


class CreateCollectionRequest(BaseModel):
    name: str = Field(
        ...,
        min_length=1,
        max_length=64,
        pattern=r"^[a-zA-Z0-9_\-]+$",
        description="Collection identifier"
    )
    dimension: int = Field(
        default=768,
        ge=1,
        le=4096,
        description="Vector dimension size (default: 768 for text-embedding-004)"
    )
    description: Optional[str] = Field(
        default=None,
        max_length=256,
        description="Human-readable description of the collection"
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "name": "machine_learning_notes",
                "dimension": 768,
                "description": "Textbook chunks and lecture notes for CS Machine Learning"
            }
        }
    )


class CollectionInfoResponse(BaseModel):
    name: str
    dimension: int
    count: int
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AddDocumentsRequest(BaseModel):
    documents: List[VectorDocumentChunk] = Field(
        ...,
        min_length=1,
        max_length=100,
        description="List of document chunks to insert"
    )


class AddDocumentsResponse(BaseModel):
    collection_name: str
    indexed_count: int
    total_documents: int


class VectorSearchResult(BaseModel):
    id: str
    text: str
    score: float
    metadata: Dict[str, Any] = Field(default_factory=dict)


class VectorSearchRequest(BaseModel):
    query: Optional[str] = Field(
        default=None,
        description="Plaintext query string. If provided, vector embedding is computed using RETRIEVAL_QUERY."
    )
    query_vector: Optional[List[float]] = Field(
        default=None,
        description="Pre-computed query vector embedding."
    )
    top_k: int = Field(
        default=5,
        ge=1,
        le=50,
        description="Maximum number of nearest neighbors to retrieve."
    )
    min_score: float = Field(
        default=0.0,
        ge=-1.0,
        le=1.0,
        description="Minimum cosine similarity cutoff threshold."
    )
    filter_metadata: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Key-value filters that candidate document chunks must strictly match."
    )

    @model_validator(mode="after")
    def validate_query_presence(self) -> "VectorSearchRequest":
        if not self.query and not self.query_vector:
            raise ValueError("Either 'query' (text) or 'query_vector' (float list) must be provided.")
        if self.query is not None and len(self.query.strip()) == 0:
            raise ValueError("'query' cannot be an empty string.")
        return self

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "query": "What is backpropagation?",
                "top_k": 3,
                "min_score": 0.5,
                "filter_metadata": {"topic": "Neural Networks"}
            }
        }
    )


class VectorSearchResponse(BaseModel):
    collection_name: str
    query: Optional[str] = None
    results: List[VectorSearchResult]
    total_candidates: int
    latency_ms: float = Field(
        default=0.0,
        description="Search execution time in milliseconds"
    )