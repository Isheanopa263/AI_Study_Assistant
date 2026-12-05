"""
Unit and integration tests for document extraction, magic-byte inspection,
format parsers (PDF, DOCX, TXT, MD), text sanitization, and extraction endpoints.
"""
import io
import zipfile
import pytest
from httpx import AsyncClient

from app.core.exceptions import DocumentProcessingException
from app.services.document_extractor import DocumentExtractor, document_extractor


def create_in_memory_docx(paragraphs: list[str]) -> bytes:
    """Helper to generate a valid in-memory DOCX file byte stream."""
    body_xml = "".join(
        f"<w:p><w:r><w:t>{p}</w:t></w:r></w:p>" for p in paragraphs
    )
    doc_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        f'<w:body>{body_xml}</w:body>'
        '</w:document>'
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", doc_xml)
        zf.writestr("[Content_Types].xml", "<Types></Types>")
    return buf.getvalue()


def create_in_memory_pdf(text_lines: list[str]) -> bytes:
    """Helper to generate a minimal valid PDF byte stream with %PDF- header."""
    # Standard minimal PDF structure
    pdf_content = (
        b"%PDF-1.4\n"
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\n"
        b"xref\n0 4\n"
        b"0000000000 65535 f \n"
        b"0000000009 00000 n \n"
        b"0000000058 00000 n \n"
        b"0000000115 00000 n \n"
        b"trailer << /Size 4 /Root 1 0 R >>\n"
        b"startxref\n190\n%%EOF\n"
    )
    return pdf_content


# ---------------------------------------------------------
# Unit Tests
# ---------------------------------------------------------

def test_extract_plain_text():
    """Verify plain text extraction and metric calculation."""
    content = b"Hello, world! This is a test note for machine learning."
    doc = document_extractor.extract("notes.txt", content)

    assert doc.filename == "notes.txt"
    assert doc.file_type == "txt"
    assert "Hello, world!" in doc.text
    assert doc.word_count == 10
    assert doc.character_count == len(doc.text)
    assert doc.page_count == 1
    assert len(doc.checksum) == 64


def test_extract_markdown():
    """Verify markdown extraction preserves headings and structure."""
    content = b"# Operating Systems\n\n- Threads\n- Processes\n- Deadlocks\n"
    doc = document_extractor.extract("os_summary.md", content)

    assert doc.file_type == "md"
    assert "# Operating Systems" in doc.text
    assert "Deadlocks" in doc.text
    assert doc.word_count == 9


def test_extract_docx_paragraphs():
    """Verify in-memory DOCX extraction parses paragraph runs correctly."""
    paragraphs = ["First section: Introduction to Data Structures.", "Second section: Arrays and Linked Lists."]
    docx_bytes = create_in_memory_docx(paragraphs)

    doc = document_extractor.extract("course.docx", docx_bytes)
    assert doc.file_type == "docx"
    assert "Introduction to Data Structures." in doc.text
    assert "Arrays and Linked Lists." in doc.text
    assert doc.word_count > 5


def test_sanitize_text_normalizes_newlines_and_spaces():
    """Verify sanitization strips null bytes and collapses excessive blank lines."""
    dirty_text = "Line 1\x00\r\n\r\n\r\n\r\nLine 2\xa0with\u200bspaces."
    cleaned = DocumentExtractor.sanitize_text(dirty_text)

    assert "\x00" not in cleaned
    assert "\xa0" not in cleaned
    assert "\u200b" not in cleaned
    assert "Line 1\n\nLine 2 withspaces." == cleaned


def test_invalid_magic_bytes_rejected():
    """Ensure spoofed files with wrong magic bytes raise DocumentProcessingException."""
    # A text file pretending to be a PDF
    fake_pdf = b"This is plain text, not a real PDF binary."
    with pytest.raises(DocumentProcessingException) as exc_info:
        document_extractor.extract("fake.pdf", fake_pdf)
    assert "Missing %PDF- header" in str(exc_info.value.message)

    # A text file pretending to be a DOCX
    fake_docx = b"Not a zip file."
    with pytest.raises(DocumentProcessingException) as exc_info:
        document_extractor.extract("fake.docx", fake_docx)
    assert "Missing ZIP header signature" in str(exc_info.value.message)


def test_binary_null_bytes_in_text_file_rejected():
    """Ensure binary data disguised as .txt is rejected."""
    corrupted_txt = b"Hello\x00\x00\x00BinaryCorruptedData"
    with pytest.raises(DocumentProcessingException) as exc_info:
        document_extractor.extract("bad.txt", corrupted_txt)
    assert "Binary null bytes detected" in str(exc_info.value.message)


# ---------------------------------------------------------
# Integration / API Tests
# ---------------------------------------------------------

@pytest.mark.asyncio
async def test_extract_api_endpoint_txt(client: AsyncClient, auth_headers: dict):
    """Verify POST /api/documents/extract with a TXT file."""
    files = {"file": ("notes.txt", b"Photosynthesis transforms light into energy.", "text/plain")}
    response = await client.post("/api/documents/extract", files=files, headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "notes.txt"
    assert data["file_type"] == "txt"
    assert "Photosynthesis" in data["text"]
    assert data["word_count"] == 5


@pytest.mark.asyncio
async def test_extract_api_endpoint_docx(client: AsyncClient, auth_headers: dict):
    """Verify POST /api/documents/extract with a generated DOCX file."""
    docx_bytes = create_in_memory_docx(["Quantum Computing", "Qubits and Entanglement"])
    files = {
        "file": (
            "quantum.docx",
            docx_bytes,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
    }
    response = await client.post("/api/documents/extract", files=files, headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert data["filename"] == "quantum.docx"
    assert data["file_type"] == "docx"
    assert "Quantum Computing" in data["text"]