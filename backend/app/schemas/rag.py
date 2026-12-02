from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class RAGSourceChunk(BaseModel):
    id: str = Field(..., description="Unique chunk identifier")
    text: str = Field(..., description="Chunk textual content")
    score: float = Field(..., description="Cosine similarity relevance score")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Chunk metadata (page, topic, etc.)")


class RAGQueryRequest(BaseModel):
    collection_name: str = Field(..., min_length=1, description="Target collection to retrieve study materials from")
    query: str = Field(..., min_length=1, description="Student's query or study question")
    top_k: int = Field(default=3, ge=1, le=10, description="Number of context chunks to inject into the prompt")
    min_score: float = Field(default=0.4, ge=-1.0, le=1.0, description="Minimum similarity score required for context inclusion")
    filter_metadata: Optional[Dict[str, Any]] = Field(default=None, description="Metadata filters to restrict candidate chunks")
    strict_mode: bool = Field(
        default=True,
        description="If True, instructs LLM to answer ONLY from context. If False, allows LLM general knowledge fallback."
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "collection_name": "machine_learning",
                "query": "How does backpropagation update weights?",
                "top_k": 3,
                "min_score": 0.5,
                "filter_metadata": {"chapter": "optimization"},
                "strict_mode": True
            }
        }
    )


class RAGQueryResponse(BaseModel):
    query: str
    answer: str
    collection_name: str
    sources: List[RAGSourceChunk]
    context_chunks_used: int
    strict_mode: bool
    latency_ms: float