"""
Vector Embedding and Semantic Similarity Engine.
Interacts with Google Gemini text-embedding-004 model via google-genai SDK.
Provides vector normalization and cosine similarity calculation utilities.
"""

import logging
import math
from typing import List, Optional, Union
from google import genai
from google.genai import types

from app.config import settings
from app.core.exceptions import AIServiceException
from app.schemas.embeddings import EmbeddingTaskType

logger = logging.getLogger("study_assistant.embeddings")

DEFAULT_EMBEDDING_MODEL = getattr(settings, "EMBEDDING_MODEL", "gemini-embedding-001")
DEFAULT_DIMENSION = 768

class EmbeddingService:
    """Service dedicated to generating embeddings and calculating semantic distances."""

    def __init__(self, client: Optional[genai.Client] = None):
        """Initialize the Gemini client for embedding operations."""
        if client is not None:
            self.client = client
        elif settings.GEMINI_API_KEY:
            self.client = genai.Client(api_key=settings.GEMINI_API_KEY)
        else:
            self.client = None

    def _ensure_client(self) -> genai.Client:
        """Validate that the Gemini client is available."""
        if not self.client:
            raise AIServiceException("Gemini client is not initialized. Ensure GEMINI_API_KEY is configured.")
        return self.client

    async def generate_embedding(
        self,
        text: str,
        task_type: EmbeddingTaskType = EmbeddingTaskType.RETRIEVAL_DOCUMENT,
        title: Optional[str] = None,
        output_dimensionality: int = DEFAULT_DIMENSION,
    ) -> List[float]:
        """
        Generate a 768-dimensional float embedding vector for a single string.
        """
        client = self._ensure_client()
        clean_text = text.strip()
        if not clean_text:
            raise ValueError("Cannot generate embedding for empty text.")

        try:
            config = types.EmbedContentConfig(
                task_type=task_type.value if isinstance(task_type, EmbeddingTaskType) else task_type,
                title=title if title else None,
                output_dimensionality=output_dimensionality,
            )

            response = await client.aio.models.embed_content(
                model=DEFAULT_EMBEDDING_MODEL,
                contents=clean_text,
                config=config,
            )

            # Extract floating-point vector coordinates
            if hasattr(response, "embeddings") and response.embeddings:
                values = response.embeddings[0].values
            elif hasattr(response, "embedding") and response.embedding:
                values = response.embedding.values
            else:
                raise AIServiceException("Gemini returned an empty embedding response.")

            return list(values)

        except Exception as exc:
            logger.error("Failed to generate embedding with Gemini: %s", str(exc), exc_info=True)
            raise AIServiceException(f"Embedding generation failed: {str(exc)}")

    async def generate_batch_embeddings(
        self,
        texts: List[str],
        task_type: EmbeddingTaskType = EmbeddingTaskType.RETRIEVAL_DOCUMENT,
        output_dimensionality: int = DEFAULT_DIMENSION,
    ) -> List[List[float]]:
        """
        Generate embeddings for a list of strings in a single batch request.
        """
        client = self._ensure_client()
        valid_texts = [t.strip() for t in texts if t.strip()]
        if not valid_texts:
            raise ValueError("Text list must contain at least one non-empty string.")

        try:
            config = types.EmbedContentConfig(
                task_type=task_type.value if isinstance(task_type, EmbeddingTaskType) else task_type,
                output_dimensionality=output_dimensionality,
            )

            response = await client.aio.models.embed_content(
                model=DEFAULT_EMBEDDING_MODEL,
                contents=valid_texts,
                config=config,
            )

            if hasattr(response, "embeddings") and response.embeddings:
                return [list(emb.values) for emb in response.embeddings]
            
            raise AIServiceException("Gemini returned an empty batch embedding response.")

        except Exception as exc:
            logger.error("Failed to generate batch embeddings: %s", str(exc), exc_info=True)
            raise AIServiceException(f"Batch embedding generation failed: {str(exc)}")

    @staticmethod
    def cosine_similarity(vector_a: List[float], vector_b: List[float]) -> float:
        """
        Calculates the Cosine Similarity between two numerical vectors:
        Cosine Similarity = (A . B) / (||A|| * ||B||)
        """
        if not vector_a or not vector_b:
            raise ValueError("Vectors cannot be empty.")

        if len(vector_a) != len(vector_b):
            raise ValueError(f"Vector dimensions do not match: {len(vector_a)} vs {len(vector_b)}")

        dot_product = sum(a * b for a, b in zip(vector_a, vector_b))
        magnitude_a = math.sqrt(sum(a * a for a in vector_a))
        magnitude_b = math.sqrt(sum(b * b for b in vector_b))

        if magnitude_a == 0.0 or magnitude_b == 0.0:
            return 0.0

        similarity = dot_product / (magnitude_a * magnitude_b)
        # Clamp against floating point precision drift
        return max(-1.0, min(1.0, float(similarity)))