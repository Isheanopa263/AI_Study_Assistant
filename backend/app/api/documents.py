"""
API Router for Document Operations (Upload, Extract, Index, List, Get, Delete, Chunks).
Supports synchronous and background asynchronous vector store ingestion.
"""
import logging
from typing import Any, Optional
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from app.core.dependencies import get_current_user, get_document_repo, get_pagination
from app.repositories.document_repository import DocumentRepository
from app.schemas.chat import PaginationParams
from app.schemas.document import (
    DocumentExtractionResponse,
    DocumentListResponse,
    DocumentResponse,
)
from app.schemas.ingestion import (
    BackgroundIndexTaskResponse,
    DocumentIndexResponse,
    IndexDocumentRequest,
    IndexingStatus,
    IngestUploadResponse,
)
from app.services.document_ingestion_service import DocumentIngestionService
from app.services.document_service import DocumentService
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/documents", tags=["Documents"])


def _extract_user_id(user: Any) -> str:
    if isinstance(user, dict):
        return user.get("user_id") or user.get("id") or str(user.get("_id", "stub-user-id"))
    return str(getattr(user, "id", getattr(user, "user_id", user)))


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    response_model_by_alias=False,
    summary="Upload and process document metadata",
)
async def upload_document(
    file: UploadFile = File(...),
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Upload and extract a document (PDF, DOCX, TXT, MD) and save to MongoDB."""
    user_id = _extract_user_id(user)
    service = DocumentService(repo)
    doc = await service.process_and_save_upload(file=file, user_id=user_id)
    return doc


@router.post(
    "/upload-and-index",
    response_model=IngestUploadResponse,
    status_code=status.HTTP_201_CREATED,
    response_model_by_alias=False,
    summary="Upload, extract, chunk, and index into vector store in one step",
)
async def upload_and_index_document(
    file: UploadFile = File(...),
    collection_name: Optional[str] = Query(None, description="Optional target vector collection"),
    chunk_size: int = Query(800, ge=50, le=4000),
    chunk_overlap: int = Query(150, ge=0, le=1000),
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Upload a file and immediately execute the end-to-end vector indexing pipeline."""
    user_id = _extract_user_id(user)
    doc_service = DocumentService(repo)
    saved_doc = await doc_service.process_and_save_upload(file=file, user_id=user_id)
    doc_id = str(saved_doc.get("document_id") or saved_doc.get("id"))
    ingestion_service = DocumentIngestionService(repo)
    index_res = await ingestion_service.index_document(
        document_id=doc_id,
        user_id=user_id,
        collection_name=collection_name,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
    )
    return IngestUploadResponse(
        id=doc_id,
        user_id=user_id,
        title=saved_doc["title"],
        file_type=saved_doc["file_type"],
        file_size=saved_doc["file_size"],
        chunk_count=index_res.chunk_count,
        collection_name=index_res.collection_name,
        status=index_res.status,
        created_at=saved_doc.get("created_at"),
    )


@router.post(
    "/{document_id}/index",
    response_model=DocumentIndexResponse,
    status_code=status.HTTP_200_OK,
    summary="Synchronously index an existing uploaded document into the vector store",
)
async def index_document_sync(
    document_id: str,
    payload: Optional[IndexDocumentRequest] = None,
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Split an existing document into chunks, compute embeddings, and index into vector store."""
    user_id = _extract_user_id(user)
    req = payload or IndexDocumentRequest()
    ingestion_service = DocumentIngestionService(repo)
    return await ingestion_service.index_document(
        document_id=document_id,
        user_id=user_id,
        collection_name=req.collection_name,
        chunk_size=req.chunk_size,
        chunk_overlap=req.chunk_overlap,
        extra_metadata=req.extra_metadata,
    )


@router.post(
    "/{document_id}/index-background",
    response_model=BackgroundIndexTaskResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue asynchronous background vector indexing task",
)
async def index_document_async(
    document_id: str,
    background_tasks: BackgroundTasks,
    payload: Optional[IndexDocumentRequest] = None,
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Offload document chunking and vector indexing to a FastAPI BackgroundTask."""
    user_id = _extract_user_id(user)
    req = payload or IndexDocumentRequest()
    await repo.get_by_id(document_id, user_id)
    ingestion_service = DocumentIngestionService(repo)
    background_tasks.add_task(
        ingestion_service.run_background_index_task,
        document_id=document_id,
        user_id=user_id,
        collection_name=req.collection_name,
        chunk_size=req.chunk_size,
        chunk_overlap=req.chunk_overlap,
        extra_metadata=req.extra_metadata,
    )
    return BackgroundIndexTaskResponse(
        message="Document vector indexing task has been queued in the background.",
        document_id=document_id,
        status=IndexingStatus.PROCESSING,
    )


@router.post(
    "/extract",
    response_model=DocumentExtractionResponse,
    status_code=status.HTTP_200_OK,
    response_model_by_alias=False,
    summary="Extract text and metadata from document without saving",
)
async def extract_document(
    file: UploadFile = File(...),
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Directly extract structured text and metadata without saving to database."""
    service = DocumentService(repo)
    return await service.extract_document_content(file=file)


@router.get(
    "/",
    response_model=DocumentListResponse,
    response_model_by_alias=False,
    summary="List documents",
)
async def list_documents(
    pagination: PaginationParams = Depends(get_pagination),
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """List documents uploaded by authenticated user."""
    user_id = _extract_user_id(user)
    service = DocumentService(repo)
    docs, total = await service.list_user_documents(
        user_id=user_id,
        skip=pagination.skip,
        limit=pagination.limit,
    )
    page = (pagination.skip // pagination.limit) + 1 if pagination.limit > 0 else 1
    return DocumentListResponse(
        documents=docs,
        total=total,
        page=page,
        limit=pagination.limit,
    )


@router.get(
    "/{document_id}",
    response_model=DocumentResponse,
    response_model_by_alias=False,
    summary="Get document by ID",
)
async def get_document(
    document_id: str,
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Retrieve document metadata by ID."""
    user_id = _extract_user_id(user)
    service = DocumentService(repo)
    return await service.get_document_by_id(document_id=document_id, user_id=user_id)


@router.get(
    "/{document_id}/chunks",
    summary="Get all indexed vector chunks for a document",
)
async def get_document_chunks(
    document_id: str,
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Retrieve indexed vector chunks for the specified document."""
    user_id = _extract_user_id(user)
    service = DocumentService(repo)
    doc = await service.get_document_by_id(document_id=document_id, user_id=user_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    collection_name = doc.get("collection_name") or f"user_{user_id}_documents"
    vector_service = VectorStoreService()
    chunks = vector_service.get_document_chunks(
        collection_name=collection_name,
        document_id=document_id,
    )
    return {
        "document_id": document_id,
        "total_chunks": len(chunks),
        "chunks": chunks,
    }


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete document",
)
async def delete_document(
    document_id: str,
    user: Any = Depends(get_current_user),
    repo: DocumentRepository = Depends(get_document_repo),
):
    """Delete document by ID."""
    user_id = _extract_user_id(user)
    service = DocumentService(repo)
    await service.delete_document(document_id=document_id, user_id=user_id)
    return None