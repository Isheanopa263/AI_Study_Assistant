"""
Service layer for document processing, storage, and text extraction rules.
"""
import hashlib
import logging
from typing import Any, List, Optional, Tuple
from fastapi import UploadFile

from app.core.exceptions import DocumentProcessingException, NotFoundException
from app.repositories.document_repository import DocumentRepository
from app.schemas.document import ExtractedDocument
from app.services.document_extractor import document_extractor
from app.utils.file_helpers import get_file_extension, sanitize_filename

logger = logging.getLogger(__name__)

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB limit
ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "text/markdown",
    "text/x-markdown",
}
CHUNK_SIZE = 64 * 1024  # 64 KB chunks


class DocumentService:
    """Service layer for document processing and business rules."""

    def __init__(self, repo: DocumentRepository):
        self.repo = repo

    async def _read_and_validate_file(self, file: UploadFile) -> Tuple[str, str, bytes]:
        """Validate filename, extension, MIME type, and read file bytes up to size limit."""
        if not file.filename:
            raise DocumentProcessingException("No filename provided.")

        clean_filename = sanitize_filename(file.filename)
        extension = get_file_extension(clean_filename)

        if extension not in ALLOWED_EXTENSIONS:
            logger.warning(
                "Rejected file extension. filename=%s ext=%s",
                clean_filename,
                extension,
            )
            raise DocumentProcessingException(
                message=f"Unsupported file type '{extension}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
                detail={"allowed_extensions": sorted(ALLOWED_EXTENSIONS)},
            )

        content_type = file.content_type or "application/octet-stream"
        if content_type not in ALLOWED_MIME_TYPES:
            logger.warning(
                "Rejected MIME type. filename=%s mime=%s",
                clean_filename,
                content_type,
            )
            raise DocumentProcessingException(
                message=f"Invalid MIME type '{content_type}'.",
                detail={"allowed_mime_types": sorted(ALLOWED_MIME_TYPES)},
            )

        total_bytes = bytearray()
        try:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break
                total_bytes.extend(chunk)
                if len(total_bytes) > MAX_FILE_SIZE_BYTES:
                    logger.warning(
                        "File exceeded size limit. filename=%s size=%s",
                        clean_filename,
                        len(total_bytes),
                    )
                    raise DocumentProcessingException(
                        message=f"File exceeds maximum allowed size of {MAX_FILE_SIZE_BYTES // (1024 * 1024)}MB.",
                        detail={"max_bytes": MAX_FILE_SIZE_BYTES, "received_bytes": len(total_bytes)},
                    )
        finally:
            await file.close()

        if len(total_bytes) == 0:
            raise DocumentProcessingException("Uploaded file is empty (0 bytes).")

        return clean_filename, extension, bytes(total_bytes)

    async def extract_document_content(self, file: UploadFile) -> ExtractedDocument:
        """Extract structured text and metadata from an uploaded file without saving."""
        clean_filename, extension, raw_bytes = await self._read_and_validate_file(file)
        return document_extractor.extract(filename=clean_filename, content=raw_bytes)

    async def process_and_save_upload(
        self,
        file: UploadFile,
        user_id: str,
    ) -> dict:
        """Validate, extract, hash, and store uploaded document metadata and content."""
        clean_filename, extension, raw_bytes = await self._read_and_validate_file(file)
        total_size = len(raw_bytes)
        checksum = hashlib.sha256(raw_bytes).hexdigest()

        # Check for duplicate
        existing_doc = await self.repo.get_by_checksum(
            user_id=user_id, checksum=checksum
        )
        if existing_doc:
            logger.info(
                "Duplicate document upload detected. user_id=%s doc_id=%s checksum=%s",
                user_id,
                existing_doc["document_id"],
                checksum,
            )
            return existing_doc

        # Extract content
        extracted = document_extractor.extract(filename=clean_filename, content=raw_bytes)

        document_data = {
            "user_id": user_id,
            "title": clean_filename,
            "file_type": extension.lstrip("."),
            "file_size": total_size,
            "checksum": checksum,
            "content": extracted.text,
            "chunk_count": 0,
            "word_count": extracted.word_count,
            "page_count": extracted.page_count,
        }

        saved_doc = await self.repo.create(document_data)
        logger.info(
            "Document uploaded successfully. doc_id=%s user_id=%s size=%s words=%s",
            saved_doc["document_id"],
            user_id,
            total_size,
            extracted.word_count,
        )
        return saved_doc

    async def get_document_by_id(self, document_id: str, user_id: str) -> dict:
        """Retrieve a specific document verifying user ownership."""
        doc = await self.repo.get_by_id(document_id, user_id)
        if not doc:
            raise NotFoundException(resource="Document", resource_id=document_id)
        return doc

    async def list_user_documents(
        self, user_id: str, skip: int = 0, limit: int = 20
    ) -> Tuple[List[dict], int]:
        """Fetch all documents belonging to a user. Returns (docs, total)."""
        return await self.repo.list_by_user(user_id, skip=skip, limit=limit)

    async def delete_document(self, document_id: str, user_id: str) -> None:
        """Delete a document verifying ownership."""
        await self.get_document_by_id(document_id, user_id)
        await self.repo.delete(document_id, user_id)
        logger.info("Document deleted. doc_id=%s user_id=%s", document_id, user_id)