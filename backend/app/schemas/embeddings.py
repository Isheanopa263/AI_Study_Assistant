"""
Pydantic Schemas for Vector Embeddings and Semantic Similarity.
Defines contracts for single embeddings, batch embeddings, and similarity metrics.
"""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class EmbeddingTaskType(str, Enum):
    """
    Task type hints directing the Gemini embedding model how to optimize coordinates.
    """
    RETRIEVAL_QUERY = "RETRIEVAL_QUERY"
    RETRIEVAL_DOCUMENT = "RETRIEVAL_DOCUMENT"
    SEMANTIC_SIMILARITY = "SEMANTIC_SIMILARITY"
    CLASSIFICATION = "CLASSIFICATION"
    CLUSTERING = "CLUSTERING"


class SingleEmbeddingRequest(BaseModel):
    """Payload for generating an embedding vector for a single string."""
    text: str = Field(
        ...,
        min_length=1,
        max_length=10000,
        description="Text content to be embedded into vector space.",
        examples=["Photosynthesis is the process by which plants synthesize nutrients from sunlight."]
    )
    task_type: EmbeddingTaskType = Field(
        default=EmbeddingTaskType.RETRIEVAL_DOCUMENT,
        description="Target semantic task optimization type."
    )
    title: Optional[str] = Field(
        default=None,
        description="Optional title of the document (recommended when task_type is RETRIEVAL_DOCUMENT)."
    )
    output_dimensionality: Optional[int] = Field(
        default=768,
        ge=64,
        le=768,
        description="Target vector dimension (default 768 for text-embedding-004)."
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "text": "Newton's second law states that Force equals mass times acceleration (F=ma).",
                "task_type": "RETRIEVAL_DOCUMENT",
                "title": "Physics Chapter 4: Dynamics",
                "output_dimensionality": 768
            }
        }
    )


class BatchEmbeddingRequest(BaseModel):
    """Payload for generating embeddings for multiple text passages in one request."""
    texts: List[str] = Field(
        ...,
        min_length=1,
        max_length=100,
        description="List of text chunks to embed concurrently."
    )
    task_type: EmbeddingTaskType = Field(
        default=EmbeddingTaskType.RETRIEVAL_DOCUMENT,
        description="Target semantic task optimization type."
    )
    output_dimensionality: Optional[int] = Field(
        default=768,
        ge=64,
        le=768,
        description="Target vector dimension."
    )


class VectorData(BaseModel):
    """Standardized numerical vector output."""
    values: List[float] = Field(..., description="Array of floating-point embedding coordinates.")
    dimension: int = Field(..., description="Length of the embedding vector (e.g., 768).")


class SingleEmbeddingResponse(BaseModel):
    """Response containing a single generated embedding vector."""
    embedding: VectorData
    model: str = Field(default="text-embedding-004", description="Name of the embedding model used.")


class BatchEmbeddingResponse(BaseModel):
    """Response containing multiple embedding vectors."""
    embeddings: List[VectorData]
    total_embeddings: int
    model: str = Field(default="text-embedding-004", description="Name of the embedding model used.")


class SimilarityRequest(BaseModel):
    """Payload for comparing the semantic similarity between two texts or vectors."""
    text_a: Optional[str] = Field(default=None, description="First text string.")
    text_b: Optional[str] = Field(default=None, description="Second text string.")
    vector_a: Optional[List[float]] = Field(default=None, description="Optional raw vector A.")
    vector_b: Optional[List[float]] = Field(default=None, description="Optional raw vector B.")


class SimilarityResponse(BaseModel):
    """Response reporting mathematical similarity score."""
    cosine_similarity: float = Field(..., description="Cosine similarity score between -1.0 and 1.0.")
    semantic_match: bool = Field(..., description="True if cosine similarity meets the threshold (>= 0.80).")