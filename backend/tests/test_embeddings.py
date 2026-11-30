"""
Unit and Integration Tests for Vector Embeddings and Semantic Similarity.
Verifies text-embedding-004 integration, cosine similarity math, and API endpoints.
"""

from unittest.mock import AsyncMock, MagicMock
import pytest
from httpx import AsyncClient

from app.api.embeddings import get_embedding_service
from app.main import app
from app.schemas.embeddings import EmbeddingTaskType
from app.services.embedding_service import EmbeddingService

pytestmark = pytest.mark.asyncio


# ============================================================================
# Unit Tests for Vector Math and Embedding Service
# ============================================================================

def test_cosine_similarity_identical_vectors():
    """Identical vectors should yield a cosine similarity of exactly 1.0."""
    vec_a = [0.1, 0.5, 0.8, -0.3]
    vec_b = [0.1, 0.5, 0.8, -0.3]
    score = EmbeddingService.cosine_similarity(vec_a, vec_b)
    assert pytest.approx(score, 1e-4) == 1.0


def test_cosine_similarity_orthogonal_vectors():
    """Orthogonal (perpendicular) vectors should yield a cosine similarity of 0.0."""
    vec_a = [1.0, 0.0, 0.0]
    vec_b = [0.0, 1.0, 0.0]
    score = EmbeddingService.cosine_similarity(vec_a, vec_b)
    assert pytest.approx(score, 1e-4) == 0.0


def test_cosine_similarity_opposite_vectors():
    """Opposite vectors should yield a cosine similarity of -1.0."""
    vec_a = [1.0, 2.0, 3.0]
    vec_b = [-1.0, -2.0, -3.0]
    score = EmbeddingService.cosine_similarity(vec_a, vec_b)
    assert pytest.approx(score, 1e-4) == -1.0


def test_cosine_similarity_dimension_mismatch_raises_error():
    """Comparing vectors of differing lengths must raise a ValueError."""
    vec_a = [1.0, 2.0]
    vec_b = [1.0, 2.0, 3.0]
    with pytest.raises(ValueError, match="Vector dimensions do not match"):
        EmbeddingService.cosine_similarity(vec_a, vec_b)


async def test_generate_embedding_service_unit():
    """Direct unit test of EmbeddingService.generate_embedding using mock Gemini client."""
    mock_client = MagicMock()
    mock_emb = MagicMock()
    mock_emb.values = [0.12, -0.34, 0.56] * 256  # 768 elements
    
    mock_response = MagicMock()
    mock_response.embeddings = [mock_emb]
    mock_client.aio.models.embed_content = AsyncMock(return_value=mock_response)

    service = EmbeddingService(client=mock_client)
    result = await service.generate_embedding(
        text="What is cell theory in biology?",
        task_type=EmbeddingTaskType.RETRIEVAL_QUERY,
    )

    assert len(result) == 768
    assert result[0] == pytest.approx(0.12)
    mock_client.aio.models.embed_content.assert_awaited_once()


# ============================================================================
# API Endpoint Integration Tests
# ============================================================================

async def test_api_generate_single_embedding_success(client: AsyncClient, auth_headers: dict):
    """Verifies POST /api/embeddings/generate returns a 768-dimensional vector."""
    mock_service = MagicMock(spec=EmbeddingService)
    dummy_vector = [0.05] * 768
    mock_service.generate_embedding = AsyncMock(return_value=dummy_vector)

    app.dependency_overrides[get_embedding_service] = lambda: mock_service

    try:
        response = await client.post(
            "/api/embeddings/generate",
            headers=auth_headers,
            json={
                "text": "Mitochondria are the powerhouses of the cell.",
                "task_type": "RETRIEVAL_DOCUMENT",
                "title": "Cell Biology",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["model"] == "text-embedding-004"
        assert data["embedding"]["dimension"] == 768
        assert len(data["embedding"]["values"]) == 768
    finally:
        app.dependency_overrides.pop(get_embedding_service, None)


async def test_api_generate_batch_embeddings_success(client: AsyncClient, auth_headers: dict):
    """Verifies POST /api/embeddings/batch returns vectors for all items."""
    mock_service = MagicMock(spec=EmbeddingService)
    dummy_vectors = [[0.01] * 768, [0.02] * 768]
    mock_service.generate_batch_embeddings = AsyncMock(return_value=dummy_vectors)

    app.dependency_overrides[get_embedding_service] = lambda: mock_service

    try:
        response = await client.post(
            "/api/embeddings/batch",
            headers=auth_headers,
            json={
                "texts": [
                    "Newton's First Law: Law of Inertia.",
                    "Newton's Second Law: F = ma.",
                ],
                "task_type": "RETRIEVAL_DOCUMENT",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["total_embeddings"] == 2
        assert len(data["embeddings"]) == 2
        assert data["embeddings"][0]["dimension"] == 768
    finally:
        app.dependency_overrides.pop(get_embedding_service, None)


async def test_api_compute_similarity_with_vectors(client: AsyncClient, auth_headers: dict):
    """Verifies POST /api/embeddings/similarity with raw vector inputs."""
    vec_a = [1.0, 0.0, 0.0]
    vec_b = [0.8, 0.6, 0.0]

    response = await client.post(
        "/api/embeddings/similarity",
        headers=auth_headers,
        json={
            "vector_a": vec_a,
            "vector_b": vec_b,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["cosine_similarity"] == pytest.approx(0.8, rel=1e-2)
    assert data["semantic_match"] is True


async def test_api_generate_embedding_empty_text_fails(client: AsyncClient, auth_headers: dict):
    """Verifies that submitting empty text fails validation with HTTP 422."""
    response = await client.post(
        "/api/embeddings/generate",
        headers=auth_headers,
        json={"text": ""},
    )
    assert response.status_code == 422