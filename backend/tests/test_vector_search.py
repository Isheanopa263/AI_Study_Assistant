import pytest
from httpx import AsyncClient
from app.schemas.vector_store import VectorDocumentChunk
from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService


@pytest.fixture
def search_store(tmp_path):
    store = VectorStoreService(storage_dir=str(tmp_path))
    store.create_collection(name="algorithms", dimension=3)
    return store


@pytest.mark.asyncio
async def test_search_top_k_ranking(search_store: VectorStoreService):
    docs = [
        VectorDocumentChunk(id="c1", text="Lowest match", embedding=[0.0, 1.0, 0.0]),   # Orthogonal (score: 0.0)
        VectorDocumentChunk(id="c2", text="Highest match", embedding=[1.0, 0.0, 0.0]),  # Parallel (score: 1.0)
        VectorDocumentChunk(id="c3", text="Medium match", embedding=[0.7, 0.7, 0.0]),   # 45 degrees (score: ~0.7)
    ]
    await search_store.add_documents("algorithms", docs)

    response = await search_store.search_collection(
        collection_name="algorithms",
        query_vector=[1.0, 0.0, 0.0],
        top_k=2
    )

    assert len(response.results) == 2
    assert response.results[0].id == "c2"
    assert pytest.approx(response.results[0].score, 0.01) == 1.0
    assert response.results[1].id == "c3"
    assert response.total_candidates == 3
    assert response.latency_ms >= 0.0


@pytest.mark.asyncio
async def test_search_min_score_cutoff(search_store: VectorStoreService):
    docs = [
        VectorDocumentChunk(id="c1", text="High relevance", embedding=[1.0, 0.0, 0.0]),
        VectorDocumentChunk(id="c2", text="Low relevance", embedding=[0.2, 0.8, 0.0]),
    ]
    await search_store.add_documents("algorithms", docs)

    response = await search_store.search_collection(
        collection_name="algorithms",
        query_vector=[1.0, 0.0, 0.0],
        top_k=5,
        min_score=0.9
    )

    assert len(response.results) == 1
    assert response.results[0].id == "c1"


@pytest.mark.asyncio
async def test_search_metadata_filtering(search_store: VectorStoreService):
    docs = [
        VectorDocumentChunk(id="c1", text="Graph BFS", embedding=[1.0, 0.0, 0.0], metadata={"topic": "graphs"}),
        VectorDocumentChunk(id="c2", text="Tree DFS", embedding=[1.0, 0.0, 0.0], metadata={"topic": "trees"}),
    ]
    await search_store.add_documents("algorithms", docs)

    response = await search_store.search_collection(
        collection_name="algorithms",
        query_vector=[1.0, 0.0, 0.0],
        top_k=5,
        filter_metadata={"topic": "trees"}
    )

    assert len(response.results) == 1
    assert response.results[0].id == "c2"
    assert response.results[0].metadata["topic"] == "trees"


@pytest.mark.asyncio
async def test_search_auto_vectorizes_query(search_store: VectorStoreService, monkeypatch):
    async def mock_generate_embedding(self, text, task_type="RETRIEVAL_QUERY"):
        assert task_type == "RETRIEVAL_QUERY"
        return [1.0, 0.0, 0.0]

    monkeypatch.setattr(EmbeddingService, "generate_embedding", mock_generate_embedding)

    docs = [
        VectorDocumentChunk(id="c1", text="Dynamic Programming", embedding=[1.0, 0.0, 0.0])
    ]
    await search_store.add_documents("algorithms", docs)

    emb_service = EmbeddingService()
    response = await search_store.search_collection(
        collection_name="algorithms",
        query="What is dynamic programming?",
        top_k=5,
        embeddings_service=emb_service
    )

    assert len(response.results) == 1
    assert response.results[0].id == "c1"
    assert response.query == "What is dynamic programming?"


@pytest.mark.asyncio
async def test_search_missing_both_query_and_vector_fails(client: AsyncClient, auth_headers: dict):
    res = await client.post(
        "/api/vector-store/collections/non_existent/search",
        headers=auth_headers,
        json={"top_k": 3}
    )
    assert res.status_code == 422


@pytest.mark.asyncio
async def test_api_search_endpoint_full_lifecycle(client: AsyncClient, auth_headers: dict, monkeypatch):
    async def mock_batch(self, texts, task_type="RETRIEVAL_DOCUMENT"):
        return [[0.1] * 768 for _ in texts]

    async def mock_single(self, text, task_type="RETRIEVAL_QUERY"):
        return [0.1] * 768

    monkeypatch.setattr(EmbeddingService, "generate_batch_embeddings", mock_batch)
    monkeypatch.setattr(EmbeddingService, "generate_embedding", mock_single)

    coll_name = "test_search_endpoint_coll"
    await client.post(
        "/api/vector-store/collections",
        headers=auth_headers,
        json={"name": coll_name, "dimension": 768}
    )

    await client.post(
        f"/api/vector-store/collections/{coll_name}/documents",
        headers=auth_headers,
        json={
            "documents": [
                {"id": "doc1", "text": "Heuristic search in AI", "metadata": {"unit": 1}},
                {"id": "doc2", "text": "Alpha-beta pruning in chess", "metadata": {"unit": 2}}
            ]
        }
    )

    search_res = await client.post(
        f"/api/vector-store/collections/{coll_name}/search",
        headers=auth_headers,
        json={
            "query": "Tell me about game trees and pruning",
            "top_k": 1,
            "filter_metadata": {"unit": 2}
        }
    )

    assert search_res.status_code == 200
    data = search_res.json()
    assert data["collection_name"] == coll_name
    assert len(data["results"]) == 1
    assert data["results"][0]["id"] == "doc2"
    assert data["results"][0]["metadata"]["unit"] == 2
    assert "latency_ms" in data

    await client.delete(f"/api/vector-store/collections/{coll_name}", headers=auth_headers)


@pytest.mark.asyncio
async def test_search_nonexistent_collection_returns_404(client: AsyncClient, auth_headers: dict):
    res = await client.post(
        "/api/vector-store/collections/ghost_collection/search",
        headers=auth_headers,
        json={"query": "hello"}
    )
    assert res.status_code == 404