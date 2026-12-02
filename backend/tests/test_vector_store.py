import pytest
from httpx import AsyncClient
from app.services.vector_store_service import VectorStoreService
from app.services.embedding_service import EmbeddingService


@pytest.fixture
def temp_vector_store(tmp_path):
    return VectorStoreService(storage_dir=str(tmp_path))


@pytest.mark.asyncio
async def test_create_and_list_collections(temp_vector_store: VectorStoreService):
    info = temp_vector_store.create_collection(
        name="test_biology",
        dimension=768,
        description="Biology course notes"
    )
    assert info.name == "test_biology"
    assert info.dimension == 768
    assert info.count == 0

    collections = temp_vector_store.list_collections()
    assert len(collections) == 1
    assert collections[0].name == "test_biology"


@pytest.mark.asyncio
async def test_duplicate_collection_error(temp_vector_store: VectorStoreService):
    temp_vector_store.create_collection(name="chemistry")
    with pytest.raises(ValueError, match="already exists"):
        temp_vector_store.create_collection(name="chemistry")


@pytest.mark.asyncio
async def test_add_documents_with_embeddings(temp_vector_store: VectorStoreService):
    from app.schemas.vector_store import VectorDocumentChunk

    temp_vector_store.create_collection(name="physics", dimension=3)
    docs = [
        VectorDocumentChunk(
            id="p1",
            text="Newton's first law of motion.",
            embedding=[1.0, 0.0, 0.0],
            metadata={"chapter": 1}
        ),
        VectorDocumentChunk(
            id="p2",
            text="Newton's second law of motion: F=ma.",
            embedding=[0.0, 1.0, 0.0],
            metadata={"chapter": 2}
        )
    ]

    count = await temp_vector_store.add_documents("physics", docs)
    assert count == 2

    info = temp_vector_store.get_collection("physics")
    assert info.count == 2


@pytest.mark.asyncio
async def test_dimension_mismatch_error(temp_vector_store: VectorStoreService):
    from app.schemas.vector_store import VectorDocumentChunk

    temp_vector_store.create_collection(name="math", dimension=3)
    docs = [
        VectorDocumentChunk(
            id="m1",
            text="Linear Algebra vector",
            embedding=[1.0, 0.0]
        )
    ]

    with pytest.raises(ValueError, match="dimension 2 does not match collection dimension 3"):
        await temp_vector_store.add_documents("math", docs)


@pytest.mark.asyncio
async def test_search_and_metadata_filter(temp_vector_store: VectorStoreService):
    from app.schemas.vector_store import VectorDocumentChunk

    temp_vector_store.create_collection(name="history", dimension=3)
    docs = [
        VectorDocumentChunk(
            id="h1",
            text="Ancient Rome history",
            embedding=[1.0, 0.0, 0.0],
            metadata={"era": "ancient"}
        ),
        VectorDocumentChunk(
            id="h2",
            text="Renaissance Florence",
            embedding=[0.9, 0.1, 0.0],
            metadata={"era": "renaissance"}
        ),
        VectorDocumentChunk(
            id="h3",
            text="Ancient Greece history",
            embedding=[0.8, 0.2, 0.0],
            metadata={"era": "ancient"}
        )
    ]
    await temp_vector_store.add_documents("history", docs)

    results = temp_vector_store.search(
        collection_name="history",
        query_vector=[1.0, 0.0, 0.0],
        top_k=5,
        filter_metadata={"era": "ancient"}
    )

    assert len(results) == 2
    assert results[0].id == "h1"
    assert results[1].id == "h3"
    assert all(r.metadata["era"] == "ancient" for r in results)


@pytest.mark.asyncio
async def test_api_collection_lifecycle(client: AsyncClient, auth_headers: dict):
    create_res = await client.post(
        "/api/vector-store/collections",
        headers=auth_headers,
        json={
            "name": "api_test_coll",
            "dimension": 768,
            "description": "Integration test collection"
        }
    )
    assert create_res.status_code == 201
    assert create_res.json()["name"] == "api_test_coll"

    list_res = await client.get("/api/vector-store/collections", headers=auth_headers)
    assert list_res.status_code == 200
    names = [c["name"] for c in list_res.json()]
    assert "api_test_coll" in names

    get_res = await client.get("/api/vector-store/collections/api_test_coll", headers=auth_headers)
    assert get_res.status_code == 200
    assert get_res.json()["count"] == 0

    del_res = await client.delete("/api/vector-store/collections/api_test_coll", headers=auth_headers)
    assert del_res.status_code == 200
    assert del_res.json()["status"] == "success"

    get_after_del = await client.get("/api/vector-store/collections/api_test_coll", headers=auth_headers)
    assert get_after_del.status_code == 404


@pytest.mark.asyncio
async def test_api_add_documents_auto_embedding(client: AsyncClient, auth_headers: dict, monkeypatch):
    async def mock_batch_embeddings(self, texts, task_type="RETRIEVAL_DOCUMENT"):
        return [[0.1] * 768 for _ in texts]

    monkeypatch.setattr(EmbeddingService, "generate_batch_embeddings", mock_batch_embeddings)

    await client.post(
        "/api/vector-store/collections",
        headers=auth_headers,
        json={"name": "auto_embed_coll", "dimension": 768}
    )

    docs_payload = {
        "documents": [
            {
                "id": "chunk_auto_1",
                "text": "Photosynthesis is the process by which green plants synthesize nutrients.",
                "metadata": {"topic": "biology"}
            },
            {
                "id": "chunk_auto_2",
                "text": "Mitochondria are the powerhouses of the cell.",
                "metadata": {"topic": "biology"}
            }
        ]
    }

    add_res = await client.post(
        "/api/vector-store/collections/auto_embed_coll/documents",
        headers=auth_headers,
        json=docs_payload
    )
    assert add_res.status_code == 201
    data = add_res.json()
    assert data["indexed_count"] == 2
    assert data["total_documents"] == 2

    await client.delete("/api/vector-store/collections/auto_embed_coll", headers=auth_headers)


@pytest.mark.asyncio
async def test_persistence_across_instances(tmp_path):
    store1 = VectorStoreService(storage_dir=str(tmp_path))
    from app.schemas.vector_store import VectorDocumentChunk

    store1.create_collection(name="persistent_coll", dimension=3)
    await store1.add_documents("persistent_coll", [
        VectorDocumentChunk(id="c1", text="Persistent text chunk", embedding=[0.5, 0.5, 0.0])
    ])

    store2 = VectorStoreService(storage_dir=str(tmp_path))
    info = store2.get_collection("persistent_coll")
    assert info.count == 1
    assert info.dimension == 3