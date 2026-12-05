"""
Unit and integration tests for recursive character chunking,
sliding-window overlap, token estimation, and chunking API endpoints.
"""
import pytest
from httpx import AsyncClient

from app.core.exceptions import DocumentProcessingException
from app.schemas.chunk import ChunkingStrategy
from app.services.chunking_service import ChunkingService, chunking_service


# ---------------------------------------------------------
# Unit Tests
# ---------------------------------------------------------

def test_token_estimation_heuristic():
    """Verify ~4 chars/token heuristic behaves correctly."""
    assert ChunkingService.estimate_tokens("") == 0
    assert ChunkingService.estimate_tokens("word") == 1
    assert ChunkingService.estimate_tokens("a" * 40) == 10
    assert ChunkingService.estimate_tokens("a" * 41) == 11


def test_short_text_single_chunk():
    """Verify text smaller than chunk_size produces exactly 1 chunk."""
    service = ChunkingService()
    text = "Short introductory note about discrete mathematics."
    chunks = service.create_chunks(text, document_id="doc_1", chunk_size=500, chunk_overlap=50)

    assert len(chunks) == 1
    assert chunks[0].text == text
    assert chunks[0].metadata.chunk_index == 0
    assert chunks[0].metadata.total_chunks == 1
    assert chunks[0].chunk_id == "doc_1_chunk_0"


def test_empty_or_whitespace_text_produces_zero_chunks():
    """Verify empty text results in empty chunk list without raising errors."""
    service = ChunkingService()
    assert service.create_chunks("", document_id="doc_1") == []
    assert service.create_chunks("     \n\n   ", document_id="doc_1") == []


def test_recursive_paragraph_and_sentence_splitting():
    """Verify splitter respects paragraph boundaries and sentence splits."""
    service = ChunkingService()
    p1 = "Paragraph 1: Fundamentals of Artificial Intelligence and Machine Learning models."
    p2 = "Paragraph 2: Deep neural networks rely on backpropagation and gradient descent optimization."
    p3 = "Paragraph 3: Transformers revolutionized NLP with self-attention mechanisms."
    full_text = f"{p1}\n\n{p2}\n\n{p3}"

    chunks = service.create_chunks(full_text, chunk_size=100, chunk_overlap=20)
    assert len(chunks) >= 2

    # Check that each chunk is within target threshold
    for c in chunks:
        assert len(c.text) <= 150  # reasonable upper bound after merging


def test_invalid_overlap_raises_exception():
    """Verify error when overlap >= chunk_size."""
    service = ChunkingService()
    with pytest.raises(DocumentProcessingException) as exc_info:
        service.split_text("Sample text", chunk_size=100, chunk_overlap=100)
    assert "must be strictly less than" in str(exc_info.value.message)


# ---------------------------------------------------------
# Integration / API Tests
# ---------------------------------------------------------

@pytest.mark.asyncio
async def test_api_split_raw_text(client: AsyncClient, auth_headers: dict):
    """Verify POST /api/chunks/split returns valid chunk response."""
    payload = {
        "text": (
            "Section 1: Operating Systems manage computer hardware and software resources. "
            "They provide common services for computer programs.\n\n"
            "Section 2: Memory management handles allocation and deallocation of memory blocks. "
            "Virtual memory enables processes to execute with non-contiguous physical memory."
        ),
        "chunk_size": 120,
        "chunk_overlap": 20,
        "strategy": "recursive",
    }
    response = await client.post("/api/chunks/split", json=payload, headers=auth_headers)
    assert response.status_code == 200

    data = response.json()
    assert data["total_chunks"] >= 2
    assert len(data["chunks"]) == data["total_chunks"]
    assert data["total_estimated_tokens"] > 0
    assert data["chunks"][0]["metadata"]["chunk_index"] == 0


@pytest.mark.asyncio
async def test_api_chunk_document_endpoint(client: AsyncClient, auth_headers: dict):
    """Verify POST /api/chunks/document attaches document_id to metadata."""
    payload = {
        "document_id": "doc_comp_sci_101",
        "text": "Data structures and algorithms form the foundation of computer science.",
        "chunk_size": 200,
        "chunk_overlap": 30,
        "metadata": {"subject": "Computer Science"},
    }
    response = await client.post("/api/chunks/document", json=payload, headers=auth_headers)
    assert response.status_code == 200

    data = response.json()
    assert data["total_chunks"] == 1
    chunk = data["chunks"][0]
    assert chunk["chunk_id"] == "doc_comp_sci_101_chunk_0"
    assert chunk["metadata"]["document_id"] == "doc_comp_sci_101"
    assert chunk["metadata"]["extra"]["subject"] == "Computer Science"


@pytest.mark.asyncio
async def test_unauthenticated_chunks_endpoint(client: AsyncClient):
    """Verify unauthenticated requests are rejected."""
    payload = {"text": "Unauthorized text", "chunk_size": 100, "chunk_overlap": 10}
    response = await client.post("/api/chunks/split", json=payload)
    assert response.status_code == 401