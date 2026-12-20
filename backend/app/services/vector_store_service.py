"""
Vector Store Service for Local JSON-Persisted Embedding & Similarity Search.
Provides collection management, cosine similarity calculation, vector search,
and document chunk extraction.
"""
import json
import logging
import math
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.schemas.vector_store import (
    CollectionInfoResponse,
    VectorDocumentChunk,
    VectorSearchResponse,
    VectorSearchResult,
)
from app.services.embedding_service import EmbeddingService

logger = logging.getLogger("study_assistant.vector_store")


class VectorStoreService:
    def __init__(self, storage_dir: Optional[str] = None):
        if storage_dir is None:
            base_dir = Path(__file__).resolve().parent.parent.parent
            self.storage_dir = base_dir / "data" / "vector_store"
        else:
            self.storage_dir = Path(storage_dir)
        self.storage_dir.mkdir(parents=True, exist_ok=True)
        self._collections: Dict[str, Dict[str, Any]] = {}
        self._load_all_collections()

    @staticmethod
    def compute_cosine_similarity(vec_a: List[float], vec_b: List[float]) -> float:
        """
        Calculates cosine similarity between two float vectors.
        Includes protection against division by zero.
        """
        if len(vec_a) != len(vec_b):
            raise ValueError(
                f"Vector dimension mismatch: len(vec_a)={len(vec_a)} != len(vec_b)={len(vec_b)}"
            )
        dot_product = sum(a * b for a, b in zip(vec_a, vec_b))
        norm_a = math.sqrt(sum(a * a for a in vec_a))
        norm_b = math.sqrt(sum(b * b for b in vec_b))
        if norm_a == 0.0 or norm_b == 0.0:
            return 0.0
        similarity = dot_product / (norm_a * norm_b)
        return float(max(-1.0, min(1.0, similarity)))

    def _get_collection_file_path(self, name: str) -> Path:
        return self.storage_dir / f"{name}.json"

    def _load_all_collections(self) -> None:
        self._collections.clear()
        for file_path in self.storage_dir.glob("*.json"):
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self._collections[data["name"]] = data
            except Exception as e:
                logger.error(f"Failed to load collection from {file_path}: {e}")

    def _save_collection_to_disk(self, name: str) -> None:
        if name not in self._collections:
            return
        file_path = self._get_collection_file_path(name)
        temp_file_path = self.storage_dir / f"{name}.json.tmp"
        data = self._collections[name]
        try:
            with open(temp_file_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2, default=str)
            os.replace(temp_file_path, file_path)
        except Exception as e:
            logger.error(f"Failed to persist collection {name} to disk: {e}")
            if temp_file_path.exists():
                try:
                    temp_file_path.unlink()
                except OSError:
                    pass
            raise

    def create_collection(
        self,
        name: str,
        dimension: int = 768,
        description: Optional[str] = None,
    ) -> CollectionInfoResponse:
        if name in self._collections:
            raise ValueError(f"Collection '{name}' already exists.")
        now = datetime.now(timezone.utc).isoformat()
        collection_data: Dict[str, Any] = {
            "name": name,
            "dimension": dimension,
            "description": description,
            "created_at": now,
            "updated_at": now,
            "documents": {},
        }
        self._collections[name] = collection_data
        self._save_collection_to_disk(name)
        return CollectionInfoResponse(
            name=name,
            dimension=dimension,
            count=0,
            description=description,
            created_at=datetime.fromisoformat(now),
            updated_at=datetime.fromisoformat(now),
        )

    def get_collection(self, name: str) -> CollectionInfoResponse:
        if name not in self._collections:
            raise KeyError(f"Collection '{name}' not found.")
        data = self._collections[name]
        return CollectionInfoResponse(
            name=data["name"],
            dimension=data["dimension"],
            count=len(data.get("documents", {})),
            description=data.get("description"),
            created_at=datetime.fromisoformat(data["created_at"]),
            updated_at=datetime.fromisoformat(data["updated_at"]),
        )

    def list_collections(self) -> List[CollectionInfoResponse]:
        results: List[CollectionInfoResponse] = []
        for name in sorted(self._collections.keys()):
            results.append(self.get_collection(name))
        return results

    def delete_collection(self, name: str) -> bool:
        if name not in self._collections:
            raise KeyError(f"Collection '{name}' not found.")
        del self._collections[name]
        file_path = self._get_collection_file_path(name)
        if file_path.exists():
            try:
                file_path.unlink()
            except OSError as e:
                logger.error(f"Failed to delete collection file {file_path}: {e}")
                raise
        return True

    async def add_documents(
        self,
        collection_name: str,
        documents: List[VectorDocumentChunk],
        embeddings_service: Optional[EmbeddingService] = None,
    ) -> int:
        if collection_name not in self._collections:
            raise KeyError(f"Collection '{collection_name}' not found.")
        collection = self._collections[collection_name]
        target_dim = collection["dimension"]
        docs_to_embed: List[VectorDocumentChunk] = []
        for doc in documents:
            if doc.embedding is None:
                docs_to_embed.append(doc)
            elif len(doc.embedding) != target_dim:
                raise ValueError(
                    f"Document '{doc.id}' embedding dimension {len(doc.embedding)} "
                    f"does not match collection dimension {target_dim}."
                )
        if docs_to_embed:
            if embeddings_service is None:
                raise ValueError("EmbeddingsService required to generate missing embeddings for documents.")
            texts = [doc.text for doc in docs_to_embed]
            computed_embeddings = await embeddings_service.generate_batch_embeddings(
                texts=texts,
                task_type="RETRIEVAL_DOCUMENT",
            )
            for doc, emb in zip(docs_to_embed, computed_embeddings):
                if len(emb) != target_dim:
                    raise ValueError(
                        f"Generated embedding dimension {len(emb)} does not match collection dimension {target_dim}."
                    )
                doc.embedding = emb
        for doc in documents:
            collection["documents"][doc.id] = {
                "id": doc.id,
                "text": doc.text,
                "embedding": doc.embedding,
                "metadata": doc.metadata,
            }
        collection["updated_at"] = datetime.now(timezone.utc).isoformat()
        self._save_collection_to_disk(collection_name)
        return len(documents)

    def get_document_chunks(
        self, collection_name: Optional[str] = None, document_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Retrieve and sort all indexed text chunks for a given document_id.
        Searches the target collection first, falling back to all collections if needed.
        """
        if not document_id:
            return []
        matching_chunks: List[Dict[str, Any]] = []
        collections_to_search = []
        if collection_name and collection_name in self._collections:
            collections_to_search.append(self._collections[collection_name])
        for name, coll in self._collections.items():
            if not collection_name or name != collection_name:
                collections_to_search.append(coll)

        for coll in collections_to_search:
            for chunk_id, chunk_data in coll.get("documents", {}).items():
                meta = chunk_data.get("metadata", {})
                if str(meta.get("document_id")) == str(document_id):
                    matching_chunks.append({
                        "id": chunk_id,
                        "chunk_id": chunk_id,
                        "document_id": str(document_id),
                        "text": chunk_data.get("text", ""),
                        "text_content": chunk_data.get("text", ""),
                        "chunk_index": meta.get("chunk_index", 0),
                        "total_chunks": meta.get("total_chunks", 0),
                        "estimated_tokens": meta.get("estimated_tokens", 0),
                        "token_count": meta.get("estimated_tokens", 0),
                        "metadata": meta,
                    })
            if matching_chunks:
                break

        matching_chunks.sort(key=lambda c: c.get("chunk_index", 0))
        return matching_chunks

    def search(
        self,
        collection_name: str,
        query_vector: List[float],
        top_k: int = 5,
        min_score: float = 0.0,
        filter_metadata: Optional[Dict[str, Any]] = None,
    ) -> List[VectorSearchResult]:
        """
        Synchronous low-level vector search by vector.
        """
        if collection_name not in self._collections:
            raise KeyError(f"Collection '{collection_name}' not found.")
        collection = self._collections[collection_name]
        target_dim = collection["dimension"]
        if len(query_vector) != target_dim:
            raise ValueError(
                f"Query vector dimension {len(query_vector)} does not match collection dimension {target_dim}."
            )
        candidates: List[VectorSearchResult] = []
        for doc_id, doc_data in collection.get("documents", {}).items():
            doc_meta = doc_data.get("metadata", {})
            if filter_metadata:
                match = True
                for k, v in filter_metadata.items():
                    if doc_meta.get(k) != v:
                        match = False
                        break
                if not match:
                    continue
            doc_vector = doc_data["embedding"]
            score = self.compute_cosine_similarity(query_vector, doc_vector)
            if score >= min_score:
                candidates.append(
                    VectorSearchResult(
                        id=doc_id,
                        text=doc_data["text"],
                        score=score,
                        metadata=doc_meta,
                    )
                )
        candidates.sort(key=lambda x: x.score, reverse=True)
        return candidates[:top_k]

    async def search_collection(
        self,
        collection_name: str,
        query: Optional[str] = None,
        query_vector: Optional[List[float]] = None,
        top_k: int = 5,
        min_score: float = 0.0,
        filter_metadata: Optional[Dict[str, Any]] = None,
        embeddings_service: Optional[EmbeddingService] = None,
    ) -> VectorSearchResponse:
        """
        High-level asynchronous search pipeline.
        Resolves plaintext queries into vectors using RETRIEVAL_QUERY task type.
        Tracks search execution latency in milliseconds.
        """
        start_time = time.perf_counter()
        if collection_name not in self._collections:
            raise KeyError(f"Collection '{collection_name}' not found.")

        if not self._collections[collection_name].get("documents"):
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return VectorSearchResponse(
                collection_name=collection_name,
                query=query,
                results=[],
                total_candidates=0,
                latency_ms=elapsed_ms,
            )
        target_vector: List[float]
        if query_vector is not None:
            target_vector = query_vector
        elif query is not None:
            if embeddings_service is None:
                raise ValueError("EmbeddingsService required to vectorize search query string.")
            target_vector = await embeddings_service.generate_embedding(
                text=query,
                task_type="RETRIEVAL_QUERY",
            )
        else:
            raise ValueError("Either query or query_vector must be supplied.")
        results = self.search(
            collection_name=collection_name,
            query_vector=target_vector,
            top_k=top_k,
            min_score=min_score,
            filter_metadata=filter_metadata,
        )
        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        total_candidates = len(self._collections[collection_name].get("documents", {}))
        return VectorSearchResponse(
            collection_name=collection_name,
            query=query,
            results=results,
            total_candidates=total_candidates,
            latency_ms=elapsed_ms,
        )