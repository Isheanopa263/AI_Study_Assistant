"""
Document Ingestion Service coordinating extraction, recursive chunking,
batch vector embeddings, vector store persistence, and MongoDB state synchronization.
"""
import logging
from typing import Any, Dict, Optional

from app.core.exceptions import DocumentProcessingException, NotFoundException
from app.repositories.document_repository import DocumentRepository
from app.schemas.ingestion import (
    DocumentIndexResponse,
    IndexingStatus,
)
from app.schemas.vector_store import VectorDocumentChunk
from app.services.chunking_service import ChunkingService, chunking_service
from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger("study_assistant.ingestion")


class DocumentIngestionService:
    """
    Coordinates end-to-end ingestion:
    Document Content -> Chunking -> Embedding -> Vector Store Indexing -> MongoDB State Update
    """

    def __init__(
        self,
        document_repo: DocumentRepository,
        vector_store_service: Optional[VectorStoreService] = None,
        embedding_service: Optional[EmbeddingService] = None,
        chunker: Optional[ChunkingService] = None,
    ):
        self.doc_repo = document_repo
        self.vector_store = vector_store_service or VectorStoreService()
        self.embedding_service = embedding_service or EmbeddingService()
        self.chunker = chunker or chunking_service

    def _resolve_collection_name(self, user_id: str, custom_name: Optional[str] = None) -> str:
        """Resolve collection name, standardizing to lowercase alphanumeric format."""
        if custom_name and custom_name.strip():
            clean = "".join(c if c.isalnum() or c in "_-" else "_" for c in custom_name.strip().lower())
            return clean
        # Default user namespace collection
        return f"user_{user_id}_documents"

    async def index_document(
        self,
        document_id: str,
        user_id: str,
        collection_name: Optional[str] = None,
        chunk_size: int = 800,
        chunk_overlap: int = 150,
        extra_metadata: Optional[Dict[str, Any]] = None,
    ) -> DocumentIndexResponse:
        """
        Execute full indexing pipeline for an existing MongoDB document:
        1. Fetch document from DB
        2. Validate text content
        3. Create/Ensure vector collection exists
        4. Split into recursive chunks
        5. Generate vector embeddings and store in vector database
        6. Update MongoDB document with chunk_count, collection_name, status=INDEXED
        """
        # Step 1: Fetch document
        doc = await self.doc_repo.get_by_id(document_id, user_id)
        if not doc:
            raise NotFoundException(resource="Document", resource_id=document_id)

        raw_text = doc.get("content", "").strip()
        if not raw_text:
            raise DocumentProcessingException(
                f"Document '{document_id}' has no extracted text content to index."
            )

        # Mark document as processing in MongoDB
        target_collection = self._resolve_collection_name(user_id, collection_name)
        await self.doc_repo.update(
            document_id=document_id,
            user_id=user_id,
            update_data={"status": IndexingStatus.PROCESSING.value, "collection_name": target_collection},
        )

        try:
            # Step 2: Ensure Vector Collection exists
            try:
                self.vector_store.get_collection(target_collection)
            except KeyError:
                self.vector_store.create_collection(
                    name=target_collection,
                    dimension=768,
                    description=f"Auto-generated vector index for user {user_id}",
                )

            # Step 3: Chunking
            custom_meta = extra_metadata or {}
            custom_meta.update({
                "document_id": document_id,
                "title": doc.get("title", ""),
                "file_type": doc.get("file_type", ""),
                "user_id": user_id,
            })

            chunks = self.chunker.create_chunks(
                text=raw_text,
                document_id=document_id,
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
                extra_metadata=custom_meta,
            )

            if not chunks:
                raise DocumentProcessingException("Chunking generated 0 chunks from document text.")

            # Step 4: Map to VectorDocumentChunk models
            vector_chunks: list[VectorDocumentChunk] = []
            total_estimated_tokens = 0

            for chunk in chunks:
                total_estimated_tokens += chunk.metadata.estimated_tokens
                vector_chunks.append(
                    VectorDocumentChunk(
                        id=chunk.chunk_id,
                        text=chunk.text,
                        embedding=None,  # Auto-embedded by vector_store using EmbeddingService
                        metadata={
                            "document_id": document_id,
                            "chunk_index": chunk.metadata.chunk_index,
                            "total_chunks": chunk.metadata.total_chunks,
                            "start_char": chunk.metadata.start_char,
                            "end_char": chunk.metadata.end_char,
                            "estimated_tokens": chunk.metadata.estimated_tokens,
                            "title": doc.get("title", ""),
                            "file_type": doc.get("file_type", ""),
                            "user_id": user_id,
                            **custom_meta,
                        },
                    )
                )

            # Step 5: Batch Embed & Store into Vector Store
            indexed_count = await self.vector_store.add_documents(
                collection_name=target_collection,
                documents=vector_chunks,
                embeddings_service=self.embedding_service,
            )

            # Step 6: Finalize state in MongoDB
            await self.doc_repo.update(
                document_id=document_id,
                user_id=user_id,
                update_data={
                    "status": IndexingStatus.INDEXED.value,
                    "chunk_count": indexed_count,
                    "collection_name": target_collection,
                },
            )

            logger.info(
                "Document '%s' successfully indexed into collection '%s' with %d chunks.",
                document_id,
                target_collection,
                indexed_count,
            )

            return DocumentIndexResponse(
                document_id=document_id,
                collection_name=target_collection,
                chunk_count=indexed_count,
                total_tokens=total_estimated_tokens,
                status=IndexingStatus.INDEXED,
            )

        except Exception as e:
            logger.error("Failed to index document %s: %s", document_id, str(e), exc_info=True)
            await self.doc_repo.update(
                document_id=document_id,
                user_id=user_id,
                update_data={"status": IndexingStatus.FAILED.value, "error_message": str(e)},
            )
            if isinstance(e, DocumentProcessingException):
                raise e
            raise DocumentProcessingException(f"Document indexing pipeline failed: {str(e)}")

    async def run_background_index_task(
        self,
        document_id: str,
        user_id: str,
        collection_name: Optional[str] = None,
        chunk_size: int = 800,
        chunk_overlap: int = 150,
        extra_metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        """Async worker method designed for execution within FastAPI BackgroundTasks."""
        try:
            logger.info("Starting background indexing task for document %s...", document_id)
            await self.index_document(
                document_id=document_id,
                user_id=user_id,
                collection_name=collection_name,
                chunk_size=chunk_size,
                chunk_overlap=chunk_overlap,
                extra_metadata=extra_metadata,
            )
            logger.info("Background indexing task completed for document %s.", document_id)
        except Exception as e:
            logger.error("Background indexing task crashed for document %s: %s", document_id, e)