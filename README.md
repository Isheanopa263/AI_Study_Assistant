# AI Study Assistant

An AI-powered conversational learning platform that helps students study smarter. The platform functions like an interactive AI tutor featuring real-time conversational streaming, pedagogical coaching, multi-format document ingestion, semantic vector search (RAG), dynamic persona switching, safety guardrails, and adaptive student mastery tracking.

---

## Tech Stack

- **Backend:** Python 3.13+, FastAPI, Starlette, Uvicorn, Pydantic V2
- **Database & Storage:** MongoDB, Motor (AsyncIO driver), In-Memory Vector Store with Cosine Similarity & MMR Reranking
- **Document Processing:** PyPDF, python-docx, Recursive Character & Semantic Token Chunkers
- **AI & LLM:** Google Gemini API (`gemini-2.5-flash`, `gemini-2.5-flash-lite`), Google `text-embedding-004` (768-dimension embeddings)
- **Frontend (Active):** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Axios, Progressive Web App (PWA)
- **Testing & Quality:** Pytest, HTTPX, Pytest-AsyncIO (156 unit & integration tests)

---

## Features

- **Conversational AI Tutor:** Interactive study assistance with Server-Sent Events (SSE) streaming for real-time response generation.
- **Resilient AI Pipeline:** Automatic retries with exponential backoff, circuit breaker protection against outages, and fallback model routing (`gemini-2.5-flash` -> `gemini-2.5-flash-lite`).
- **Dynamic Persona Engine:** Switchable AI tutor personalities (Socratic Guide, Professor, Peer Tutor, Exam Prep Coach, Concise Summarizer, and Custom Persona builder).
- **Safety & Educational Guardrails:** Multi-layered input/output validation preventing prompt injections, jailbreaks, toxicity, and off-topic domain drift.
- **Adaptive Mastery & Dynamic Difficulty:** Real-time student comprehension evaluation and automated prompt adaptation across Beginner, Intermediate, and Advanced mastery levels.
- **Multi-Format Document Processing:** Upload and extract clean text and metadata from PDF, DOCX, TXT, and Markdown files.
- **Recursive & Semantic Chunking:** Intelligent text splitting with configurable chunk sizes, overlap, and token-aware boundaries.
- **Vector Embeddings & Retrieval-Augmented Generation (RAG):** Context-aware queries grounded directly in student notes with similarity scoring, MMR diversity filtering, and strict source citations.
- **Background Task Processing:** Non-blocking asynchronous job execution for study summaries, document vector indexing, flashcards, and analytics.
- **JWT Authentication & Security:** Secure token-based auth with bcrypt password hashing and user session isolation.

---

## Getting Started

### 1. Prerequisites

- Python 3.13 or higher
- Node.js 18+ and npm
- MongoDB running locally or a MongoDB Atlas connection URI
- Google Gemini API Key

---

### 2. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv venv

# Windows (Git Bash):
source venv/Scripts/activate
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Create a `.env` file in the `backend/` directory:

```env
PROJECT_NAME="AI Study Assistant API"
ENVIRONMENT=development
DEBUG=True

MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=study_assistant_db

GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
GEMINI_FALLBACK_MODEL=gemini-2.5-flash-lite
GEMINI_TEMPERATURE=0.7
GEMINI_MAX_TOKENS=1024

JWT_SECRET_KEY=your_jwt_secret_key_change_in_production
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

RATE_LIMIT_PER_MINUTE=10
```

Start the backend server:

```bash
uvicorn app.main:app --reload
```

- API Base URL: `http://127.0.0.1:8000`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

---

### 3. Frontend Setup

```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

- Web App Base URL: `http://localhost:5173`

---

## Running Backend Tests

Run the complete test suite (156 passing tests):

```bash
# From the backend directory with virtual environment activated
python -m pytest
```

---

## API Overview

### Authentication & Users

- `POST /api/auth/register` - Register a new user account
- `POST /api/auth/login` - Authenticate and receive a JWT access token
- `GET /api/users/me` - Get current authenticated user profile

### Chat & Sessions

- `POST /api/chat/sessions` - Create a new study session
- `GET /api/chat/sessions` - List user sessions
- `GET /api/chat/sessions/{id}` - Get session details
- `GET /api/chat/sessions/{id}/full` - Get session details with full message history
- `DELETE /api/chat/sessions/{id}` - Delete a session
- `GET /api/chat/sessions/{id}/messages` - Get paginated messages
- `POST /api/chat/sessions/{id}/messages` - Send a message and get an AI answer
- `POST /api/chat/sessions/{id}/stream` - Stream AI answers via SSE
- `POST /api/chat/sessions/{id}/grounded` - Document-grounded study query
- `POST /api/chat/sessions/{id}/tools` - Tool-augmented AI chat
- `POST /api/chat/sessions/{id}/coaching` - Multi-turn Socratic coaching turn
- `POST /api/chat/sessions/{id}/summarize` - Synchronous session summary
- `POST /api/chat/sessions/{id}/summarize/background` - Queue background summarization

### Document Ingestion & Chunking

- `POST /api/documents/upload` - Upload PDF, DOCX, TXT, or MD files
- `POST /api/documents/upload-and-index` - Upload and index document directly into vector store
- `POST /api/documents/{id}/index` - Synchronously index stored document into vector collection
- `POST /api/documents/{id}/index-background` - Index document in background worker
- `POST /api/documents/extract` - Extract text directly from uploaded file
- `GET /api/documents/` - List user uploaded documents
- `GET /api/documents/{id}` - Get single document details
- `DELETE /api/documents/{id}` - Delete document and associated chunks
- `POST /api/chunks/split` - Split arbitrary text using recursive or semantic chunking
- `POST /api/chunks/document` - Chunk an uploaded document

### Embeddings, Vector Store & RAG

- `POST /api/embeddings/generate` - Generate vector embeddings via `text-embedding-004`
- `POST /api/embeddings/batch` - Batch generate embeddings with concurrency control
- `POST /api/vector-store/collections/{name}/documents` - Insert vector documents with metadata
- `POST /api/vector-store/collections/{name}/search` - Vector similarity and MMR search
- `POST /api/rag/query` - End-to-end grounded RAG study query with citation metadata

### Personas, Guardrails & Adaptive Tutoring

- `GET /api/personas/` - List available tutor personas and configurations
- `POST /api/personas/compile-prompt` - Compile dynamic system prompt with persona, mastery & guardrails
- `POST /api/guardrails/validate` - Validate input/output text against security and domain rules
- `GET /api/adaptive/profile` - Fetch current user mastery level and comprehension metrics
- `POST /api/adaptive/signal` - Ingest quiz/comprehension signals to adapt learning difficulty
- `POST /api/adaptive/context` - Get active adaptive instructions for AI prompt injection
- `POST /api/adaptive/reset` - Reset student mastery profile to baseline

### System & Resilience

- `GET /api/chat/resilience/status` - Circuit breaker metrics and AI health
- `GET /api/health` - System health check

---

## Development Roadmap

- [x] **Phase 1 & 2:** FastAPI Core, MongoDB Motor Layer, JWT Auth, AI Client, SSE Streaming, Resilience & Background Tasks
- [x] **Phase 7:** Google `text-embedding-004` Embeddings, Vector Store Engine, MMR Reranking & RAG Pipeline
- [x] **Phase 8:** Dynamic Persona Engine, Content Guardrails & Adaptive Tutoring Feedback Loops
- [x] **Phase 6:** Document Parsing (PDF, DOCX, TXT, MD), Recursive Chunkers & Async Ingestion Pipeline
- [ ] **Phase 4 (In Progress):** React 18, TypeScript, Tailwind CSS, Vite & PWA Web Frontend
- [ ] **Phase 9:** Flashcard Generator, Spaced Repetition (SM-2 Algorithm) & Quiz Engine
- [ ] **Phase 10 & 3:** MongoDB Atlas, Docker Containerization, CI/CD & Cloud Deployment
