"""
Recursive hierarchical text chunking service with sliding-window overlap,
token estimation heuristics, and metadata preservation.
"""
import math
import re
from typing import Any, Dict, List, Optional

from app.core.exceptions import DocumentProcessingException
from app.core.logging import get_logger
from app.schemas.chunk import (
    ChunkMetadata,
    ChunkResponse,
    ChunkingStrategy,
    DocumentChunk,
)

logger = get_logger(__name__)


class ChunkingService:
    """
    Splits text recursively across hierarchical boundary separators
    while maintaining overlap and contextual metadata.
    """

    DEFAULT_CHUNK_SIZE = 800
    DEFAULT_CHUNK_OVERLAP = 150

    # Hierarchical separators ordered from largest semantic block to smallest
    DEFAULT_SEPARATORS = [
        "\n\n",   # Paragraph / Section breaks
        "\n",     # Line breaks / List items
        ". ",     # Sentence boundary
        "? ",     # Question boundary
        "! ",     # Exclamation boundary
        "; ",     # Clause boundary
        ", ",     # Comma pause
        " ",      # Word boundary
        "",       # Individual character fallback
    ]

    @staticmethod
    def estimate_tokens(text: str) -> int:
        """Estimate token count based on the standard 4-chars-per-token heuristic."""
        if not text:
            return 0
        return max(1, math.ceil(len(text) / 4))

    def _split_text_with_separator(
        self, text: str, separator: str
    ) -> List[str]:
        """Split text by separator, keeping the separator attached or preserved."""
        if not separator:
            return list(text)
        return text.split(separator)

    def _recursive_split(
        self,
        text: str,
        separators: List[str],
        chunk_size: int,
    ) -> List[str]:
        """
        Recursively split text by stepping down the separator hierarchy
        when segments exceed chunk_size.
        """
        final_pieces: List[str] = []
        if not text:
            return final_pieces

        # Find the first separator present in the text
        separator = separators[-1]
        new_separators: List[str] = []

        for i, sep in enumerate(separators):
            if sep == "":
                separator = sep
                break
            if sep in text:
                separator = sep
                new_separators = separators[i + 1 :]
                break

        splits = self._split_text_with_separator(text, separator)
        good_splits: List[str] = []

        for s in splits:
            if not s and separator != "":
                continue
            if len(s) < chunk_size:
                good_splits.append(s)
            else:
                # If segment is still too big, recurse with next finer separator
                if good_splits:
                    merged = self._merge_splits(good_splits, separator, chunk_size, 0)
                    final_pieces.extend(merged)
                    good_splits = []
                if not new_separators:
                    final_pieces.append(s)
                else:
                    other_pieces = self._recursive_split(s, new_separators, chunk_size)
                    final_pieces.extend(other_pieces)

        if good_splits:
            merged = self._merge_splits(good_splits, separator, chunk_size, 0)
            final_pieces.extend(merged)

        return final_pieces

    def _merge_splits(
        self,
        splits: List[str],
        separator: str,
        chunk_size: int,
        chunk_overlap: int,
    ) -> List[str]:
        """
        Combine smaller sub-splits into chunks up to chunk_size,
        applying sliding-window overlap between consecutive chunks.
        """
        docs: List[str] = []
        current_doc: List[str] = []
        total_len = 0
        sep_len = len(separator) if separator else 0

        for split in splits:
            split_len = len(split)
            candidate_len = total_len + split_len + (sep_len if current_doc else 0)

            if candidate_len > chunk_size and current_doc:
                doc_text = separator.join(current_doc)
                if doc_text.strip():
                    docs.append(doc_text.strip())

                # Build overlap window from tail of current_doc
                while total_len > chunk_overlap and len(current_doc) > 1:
                    popped = current_doc.pop(0)
                    total_len -= len(popped) + sep_len

                # Check if even with 1 item it exceeds chunk_size
                if current_doc and (total_len + split_len + sep_len > chunk_size):
                    current_doc = []
                    total_len = 0

            current_doc.append(split)
            total_len += split_len + (sep_len if len(current_doc) > 1 else 0)

        if current_doc:
            doc_text = separator.join(current_doc)
            if doc_text.strip():
                docs.append(doc_text.strip())

        return docs

    def split_text(
        self,
        text: str,
        chunk_size: int = DEFAULT_CHUNK_SIZE,
        chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
        separators: Optional[List[str]] = None,
    ) -> List[str]:
        """
        High-level splitting function. Recursively breaks text and applies overlap.
        """
        if not text or not text.strip():
            return []

        if chunk_overlap >= chunk_size:
            raise DocumentProcessingException(
                f"chunk_overlap ({chunk_overlap}) must be strictly less than chunk_size ({chunk_size})."
            )

        seps = separators or self.DEFAULT_SEPARATORS
        raw_splits = self._recursive_split(text, seps, chunk_size)
        return self._merge_splits(raw_splits, " ", chunk_size, chunk_overlap)

    def create_chunks(
        self,
        text: str,
        document_id: str = "",
        chunk_size: int = DEFAULT_CHUNK_SIZE,
        chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
        strategy: ChunkingStrategy = ChunkingStrategy.RECURSIVE,
        extra_metadata: Optional[Dict[str, Any]] = None,
    ) -> List[DocumentChunk]:
        """
        Splits text and packages into structured DocumentChunk models with character offsets,
        token counts, and indexing metadata.
        """
        clean_text = text.strip()
        if not clean_text:
            return []

        extra = extra_metadata or {}
        raw_chunks = self.split_text(clean_text, chunk_size=chunk_size, chunk_overlap=chunk_overlap)
        total_chunks = len(raw_chunks)
        document_chunks: List[DocumentChunk] = []

        current_search_idx = 0
        for idx, chunk_text in enumerate(raw_chunks):
            # Compute character offsets
            start_char = clean_text.find(chunk_text[:30], current_search_idx)
            if start_char == -1:
                start_char = current_search_idx
            end_char = start_char + len(chunk_text)
            current_search_idx = max(0, end_char - chunk_overlap)

            chunk_id = f"{document_id}_chunk_{idx}" if document_id else f"chunk_{idx}"
            estimated_tokens = self.estimate_tokens(chunk_text)

            metadata = ChunkMetadata(
                document_id=document_id,
                chunk_index=idx,
                total_chunks=total_chunks,
                start_char=start_char,
                end_char=end_char,
                estimated_tokens=estimated_tokens,
                extra=extra,
            )

            document_chunks.append(
                DocumentChunk(
                    chunk_id=chunk_id,
                    text=chunk_text,
                    metadata=metadata,
                )
            )

        logger.info(
            "Chunked document '%s': %d chunks generated (size=%d, overlap=%d)",
            document_id or "raw_text",
            total_chunks,
            chunk_size,
            chunk_overlap,
        )
        return document_chunks

    def process_chunk_request(
        self,
        text: str,
        document_id: str = "",
        chunk_size: int = DEFAULT_CHUNK_SIZE,
        chunk_overlap: int = DEFAULT_CHUNK_OVERLAP,
        strategy: ChunkingStrategy = ChunkingStrategy.RECURSIVE,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> ChunkResponse:
        """Convenience method returning a validated ChunkResponse schema."""
        chunks = self.create_chunks(
            text=text,
            document_id=document_id,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            strategy=strategy,
            extra_metadata=metadata,
        )

        total_chars = sum(len(c.text) for c in chunks)
        total_tokens = sum(c.metadata.estimated_tokens for c in chunks)

        return ChunkResponse(
            chunks=chunks,
            total_chunks=len(chunks),
            total_characters=total_chars,
            total_estimated_tokens=total_tokens,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
        )


# Global singleton instance
chunking_service = ChunkingService()