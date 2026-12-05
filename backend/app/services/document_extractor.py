"""
Document Extractor Engine supporting PDF, DOCX, TXT, and Markdown parsing,
magic-byte validation, and text normalization.
"""
import hashlib
import io
import re
import zipfile
import xml.etree.ElementTree as ET
from typing import Dict, Tuple, Optional

from app.core.exceptions import DocumentProcessingException
from app.core.logging import get_logger
from app.schemas.document import ExtractedDocument

logger = get_logger(__name__)

try:
    import pypdf
    PYPDF_AVAILABLE = True
except ImportError:  # pragma: no cover
    pypdf = None
    PYPDF_AVAILABLE = False


class DocumentExtractor:
    """Multi-format document parsing and sanitization engine."""

    # Magic byte signatures
    PDF_MAGIC = b"%PDF-"
    ZIP_MAGIC = b"PK\x03\x04"

    SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}

    @staticmethod
    def calculate_checksum(data: bytes) -> str:
        """Compute SHA-256 checksum of raw binary data."""
        return hashlib.sha256(data).hexdigest()

    @staticmethod
    def sanitize_text(text: str) -> str:
        """
        Normalize text: strip null bytes, zero-width characters,
        standardize line endings to '\n', and collapse excessive empty lines.
        """
        if not text:
            return ""

        # Remove null bytes and invisible unicode characters
        text = text.replace("\x00", "")
        text = text.replace("\xa0", " ").replace("\u200b", "").replace("\ufeff", "")

        # Standardize newlines
        text = text.replace("\r\n", "\n").replace("\r", "\n")

        # Collapse 3+ consecutive newlines to 2
        text = re.sub(r"\n{3,}", "\n\n", text)

        return text.strip()

    @classmethod
    def validate_magic_bytes(cls, extension: str, content: bytes) -> None:
        """Verify leading file signatures to prevent disguised/malicious uploads."""
        if not content:
            raise DocumentProcessingException("Uploaded file content is empty.")

        ext = extension.lower()

        if ext == ".pdf":
            if not content.startswith(cls.PDF_MAGIC):
                raise DocumentProcessingException(
                    "Invalid PDF file: Missing %PDF- header signature."
                )

        elif ext == ".docx":
            if not content.startswith(cls.ZIP_MAGIC):
                raise DocumentProcessingException(
                    "Invalid DOCX file: Missing ZIP header signature."
                )
            try:
                with zipfile.ZipFile(io.BytesIO(content)) as zf:
                    if "word/document.xml" not in zf.namelist():
                        raise DocumentProcessingException(
                            "Invalid DOCX file: Missing word/document.xml archive structure."
                        )
            except zipfile.BadZipFile as e:
                raise DocumentProcessingException(f"Corrupted DOCX archive: {str(e)}")

        elif ext in {".txt", ".md"}:
            # Text files must not contain binary null bytes in initial 512 bytes
            header_sample = content[:512]
            if b"\x00" in header_sample:
                raise DocumentProcessingException(
                    f"Invalid text file '{ext}': Binary null bytes detected."
                )

    @classmethod
    def extract_text_from_txt_or_md(cls, content: bytes) -> str:
        """Decode plain text or markdown trying common encodings."""
        for encoding in ("utf-8", "utf-16", "latin-1", "cp1252"):
            try:
                return content.decode(encoding)
            except (UnicodeDecodeError, LookupError):
                continue

        # Ultimate fallback
        return content.decode("utf-8", errors="replace")

    @classmethod
    def extract_text_from_docx(cls, content: bytes) -> str:
        """Extract paragraph and table text from DOCX XML tree without external dependencies."""
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as docx_zip:
                xml_content = docx_zip.read("word/document.xml")
                tree = ET.fromstring(xml_content)

                # WordML XML Namespace
                ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
                paragraphs = []

                # Iterate through all paragraph nodes
                for p in tree.iterfind(".//w:p", ns):
                    texts = [
                        node.text
                        for node in p.iterfind(".//w:t", ns)
                        if node.text is not None
                    ]
                    if texts:
                        paragraphs.append("".join(texts))

                return "\n\n".join(paragraphs)
        except Exception as e:
            logger.error("Failed to parse DOCX content: %s", str(e))
            raise DocumentProcessingException(f"Failed to extract DOCX text: {str(e)}")

    @classmethod
    def extract_text_from_pdf(cls, content: bytes) -> Tuple[str, int]:
        """Extract text and page count from PDF binary stream using pypdf."""
        if not PYPDF_AVAILABLE:  # pragma: no cover
            raise DocumentProcessingException(
                "pypdf package is not installed. PDF extraction unavailable."
            )

        try:
            reader = pypdf.PdfReader(io.BytesIO(content))
            if reader.is_encrypted:
                try:
                    # Attempt empty password decryption
                    reader.decrypt("")
                except Exception:
                    raise DocumentProcessingException("Password-protected PDF files are not supported.")

            page_count = len(reader.pages)
            extracted_pages = []

            for page in reader.pages:
                page_text = page.extract_text() or ""
                extracted_pages.append(page_text)

            full_text = "\n\n".join(extracted_pages)
            return full_text, max(1, page_count)

        except Exception as e:
            if isinstance(e, DocumentProcessingException):
                raise e
            logger.error("Failed to parse PDF content: %s", str(e))
            raise DocumentProcessingException(f"Failed to extract PDF text: {str(e)}")

    @classmethod
    def extract(cls, filename: str, content: bytes, file_type: Optional[str] = None) -> ExtractedDocument:
        """
        Main extraction entry point.
        Validates magic bytes, extracts text based on extension, sanitizes, and computes metrics.
        """
        if not filename:
            raise DocumentProcessingException("Filename is required for document extraction.")

        # Determine extension
        dot_idx = filename.rfind(".")
        if dot_idx == -1:
            raise DocumentProcessingException(f"Filename '{filename}' has no extension.")
        ext = filename[dot_idx:].lower()

        if ext not in cls.SUPPORTED_EXTENSIONS:
            raise DocumentProcessingException(
                f"Unsupported file extension '{ext}'. Supported: {', '.join(sorted(cls.SUPPORTED_EXTENSIONS))}"
            )

        # 1. Validate magic bytes
        cls.validate_magic_bytes(ext, content)

        # 2. Extract raw text and page count
        page_count = 1
        if ext in {".txt", ".md"}:
            raw_text = cls.extract_text_from_txt_or_md(content)
        elif ext == ".docx":
            raw_text = cls.extract_text_from_docx(content)
        elif ext == ".pdf":
            raw_text, page_count = cls.extract_text_from_pdf(content)
        else:  # pragma: no cover
            raw_text = ""

        # 3. Sanitize
        clean_text = cls.sanitize_text(raw_text)
        checksum = cls.calculate_checksum(content)

        # 4. Compute metrics
        word_count = len(clean_text.split()) if clean_text else 0
        character_count = len(clean_text)

        metadata = {
            "source_format": ext.lstrip("."),
            "byte_size": len(content),
            "is_empty": (character_count == 0),
        }

        return ExtractedDocument(
            filename=filename,
            file_type=ext.lstrip("."),
            text=clean_text,
            page_count=page_count,
            word_count=word_count,
            character_count=character_count,
            checksum=checksum,
            metadata=metadata,
        )


# Global singleton instance
document_extractor = DocumentExtractor()