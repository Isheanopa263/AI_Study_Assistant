"""
Unit and integration tests for the Document Ingestion Pipeline,
FastAPI BackgroundTasks vector indexing, and vector store synchronization.
"""
import pytest
from httpx import AsyncClient

from app.schemas.ingestion import IndexingStatus
from app.services.embedding_service import EmbeddingService


@pytest.fixture(autouse=True)
def mock_embedding_batch(monkeypatch):
    """Mock batch embeddings to run instantly without external Gemini API calls."""
    async def fake_batch_embeddings(self, texts, task_type="RETRIEVAL_DOCUMENT", output_dimensionality=768):
        return [[0.05] * output_dimensionality for _ in texts]

    monkeypatch.setattr(EmbeddingService, "generate_batch_embeddings", fake_batch_embeddings)


# ---------------------------------------------------------
# Integration / API Tests
# ---------------------------------------------------------

@pytest.mark.asyncio
async def test_upload_and_index_pipeline_txt(client: AsyncClient, auth_headers: dict):
    """Verify all-in-one POST /api/documents/upload-and-index."""
    file_content = (
        b"Chapter 1: Neural Networks.\n\n"
        b"Artificial neural networks are computing systems inspired by the biological neural networks.\n\n"
        b"Chapter 2: Backpropagation.\n\n"
        b"Backpropagation is an algorithm for calculating gradients in gradient-based optimization methods."
    )
    files = {"file": ("deep_learning.txt", file_content, "text/plain")}

    response = await client.post(
        "/api/documents/upload-and-index?chunk_size=100&chunk_overlap=20",
        files=files,
        headers=auth_headers,
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "deep_learning.txt"
    assert data["file_type"] == "txt"
    assert data["status"] == IndexingStatus.INDEXED.value
    assert data["chunk_count"] >= 2
    assert "collection_name" in data


@pytest.mark.asyncio
async def test_synchronous_document_indexing(client: AsyncClient, auth_headers: dict):
    """Verify uploading a document first, then calling POST /api/documents/{id}/index."""
    # 1. Upload basic document
    file_content = b"Operating Systems: Processes, Virtual Memory, and Concurrency Controls."
    files = {"file": ("os_notes.txt", file_content, "text/plain")}
    upload_res = await client.post("/api/documents/upload", files=files, headers=auth_headers)
    assert upload_res.status_code == 201
    doc_id = upload_res.json()["document_id"]

    # 2. Trigger synchronous indexing
    index_payload = {
        "collection_name": "custom_os_collection",
        "chunk_size": 150,
        "chunk_overlap": 20,
    }
    index_res = await client.post(
        f"/api/documents/{doc_id}/index",
        json=index_payload,
        headers=auth_headers,
    )
    assert index_res.status_code == 200
    idx_data = index_res.json()
    assert idx_data["document_id"] == doc_id
    assert idx_data["collection_name"] == "custom_os_collection"
    assert idx_data["status"] == IndexingStatus.INDEXED.value
    assert idx_data["chunk_count"] >= 1


@pytest.mark.asyncio
async def test_background_document_indexing_returns_202(client: AsyncClient, auth_headers: dict):
    """Verify POST /api/documents/{id}/index-background returns 202 Accepted immediately."""
    # 1. Upload document
    files = {"file": ("async_notes.txt", b"Asynchronous execution with FastAPI BackgroundTasks.", "text/plain")}
    upload_res = await client.post("/api/documents/upload", files=files, headers=auth_headers)
    assert upload_res.status_code == 201
    doc_id = upload_res.json()["document_id"]

    # 2. Trigger background indexing
    bg_res = await client.post(
        f"/api/documents/{doc_id}/index-background",
        json={"chunk_size": 200, "chunk_overlap": 30},
        headers=auth_headers,
    )
    assert bg_res.status_code == 202
    bg_data = bg_res.json()
    assert bg_data["document_id"] == doc_id
    assert bg_data["status"] == IndexingStatus.PROCESSING.value
    assert "queued" in bg_data["message"].lower()


@pytest.mark.asyncio
async def test_index_nonexistent_document_returns_404(client: AsyncClient, auth_headers: dict):
    """Verify attempting to index a non-existent document ID returns 404 Not Found."""
    fake_oid = "507f1f77bcf86cd799439011"
    response = await client.post(f"/api/documents/{fake_oid}/index", headers=auth_headers)
    assert response.status_code == 404