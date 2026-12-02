import pytest
from httpx import AsyncClient
from app.schemas.vector_store import VectorDocumentChunk
from app.services.ai_service import AIService
from app.services.embedding_service import EmbeddingService
from app.services.rag_service import RAGService
from app.services.vector_store_service import VectorStoreService


@pytest.fixture
def rag_environment(tmp_path):
    vector_store = VectorStoreService(storage_dir=str(tmp_path))
    embeddings_service = EmbeddingService()
    ai_service = AIService()
    rag_service = RAGService(
        vector_store_service=vector_store,
        embeddings_service=embeddings_service,
        ai_service=ai_service,
    )
    return vector_store, embeddings_service, ai_service, rag_service


@pytest.mark.asyncio
async def test_rag_context_prompt_formatting(rag_environment):
    _, _, _, rag_service = rag_environment

    from app.schemas.rag import RAGSourceChunk
    sources = [
        RAGSourceChunk(id="c1", text="Mitochondria produce ATP.", score=0.92, metadata={"page": 10}),
        RAGSourceChunk(id="c2", text="ATP is cellular energy.", score=0.88, metadata={"page": 11}),
    ]

    prompt = rag_service.build_context_prompt("What is ATP?", sources)
    assert "--- BEGIN STUDY MATERIAL CONTEXT ---" in prompt
    assert "[Source 1 - ID: c1 (Relevance: 0.92) | Metadata: {'page': 10}]" in prompt
    assert "Mitochondria produce ATP." in prompt
    assert "Student Question: What is ATP?" in prompt


@pytest.mark.asyncio
async def test_rag_strict_mode_empty_context_early_exit(rag_environment, monkeypatch):
    vector_store, _, _, rag_service = rag_environment
    vector_store.create_collection("empty_coll", dimension=3)

    async def mock_query_emb(self, text, task_type="RETRIEVAL_QUERY"):
        return [1.0, 0.0, 0.0]

    monkeypatch.setattr(EmbeddingService, "generate_embedding", mock_query_emb)

    response = await rag_service.answer_query(
        collection_name="empty_coll",
        query="Explain quantum gravity",
        strict_mode=True,
    )

    assert response.context_chunks_used == 0
    assert len(response.sources) == 0
    assert "do not contain sufficient information" in response.answer


@pytest.mark.asyncio
async def test_rag_successful_grounded_answer(rag_environment, monkeypatch):
    vector_store, embeddings_service, ai_service, rag_service = rag_environment
    vector_store.create_collection("bio_coll", dimension=3)

    docs = [
        VectorDocumentChunk(
            id="bio_1",
            text="Photosynthesis converts sunlight into glucose.",
            embedding=[1.0, 0.0, 0.0],
            metadata={"chapter": "botany"}
        )
    ]
    await vector_store.add_documents("bio_coll", docs)

    async def mock_query_emb(self, text, task_type="RETRIEVAL_QUERY"):
        return [1.0, 0.0, 0.0]

    async def mock_chat(self, messages, system_instruction=None, **kwargs):
        return "Photosynthesis produces glucose using solar energy [Source: bio_1]."

    monkeypatch.setattr(EmbeddingService, "generate_embedding", mock_query_emb)
    monkeypatch.setattr(AIService, "chat", mock_chat)

    response = await rag_service.answer_query(
        collection_name="bio_coll",
        query="What does photosynthesis produce?",
        top_k=1,
        strict_mode=True,
    )

    assert response.context_chunks_used == 1
    assert response.sources[0].id == "bio_1"
    assert response.sources[0].metadata["chapter"] == "botany"
    assert "Photosynthesis produces glucose" in response.answer


@pytest.mark.asyncio
async def test_rag_api_endpoint_integration(client: AsyncClient, auth_headers: dict, monkeypatch):
    async def mock_batch(self, texts, task_type="RETRIEVAL_DOCUMENT"):
        return [[0.1] * 768 for _ in texts]

    async def mock_single(self, text, task_type="RETRIEVAL_QUERY"):
        return [0.1] * 768

    async def mock_chat(self, messages, system_instruction=None, **kwargs):
        return "Grounded answer based on course notes."

    monkeypatch.setattr(EmbeddingService, "generate_batch_embeddings", mock_batch)
    monkeypatch.setattr(EmbeddingService, "generate_embedding", mock_single)
    monkeypatch.setattr(AIService, "chat", mock_chat)

    coll = "api_rag_coll"
    await client.post(
        "/api/vector-store/collections",
        headers=auth_headers,
        json={"name": coll, "dimension": 768}
    )

    await client.post(
        f"/api/vector-store/collections/{coll}/documents",
        headers=auth_headers,
        json={
            "documents": [
                {"id": "c1", "text": "Operating systems manage CPU and RAM.", "metadata": {"unit": 1}}
            ]
        }
    )

    rag_res = await client.post(
        "/api/rag/query",
        headers=auth_headers,
        json={
            "collection_name": coll,
            "query": "What do operating systems manage?",
            "top_k": 2,
            "min_score": 0.0,
            "strict_mode": True
        }
    )

    assert rag_res.status_code == 200
    data = rag_res.json()
    assert data["collection_name"] == coll
    assert data["context_chunks_used"] == 1
    assert data["sources"][0]["id"] == "c1"
    assert "Grounded answer" in data["answer"]
    assert "latency_ms" in data

    await client.delete(f"/api/vector-store/collections/{coll}", headers=auth_headers)


@pytest.mark.asyncio
async def test_rag_api_nonexistent_collection_returns_404(client: AsyncClient, auth_headers: dict):
    res = await client.post(
        "/api/rag/query",
        headers=auth_headers,
        json={
            "collection_name": "ghost_notes",
            "query": "What is this?"
        }
    )
    assert res.status_code == 404