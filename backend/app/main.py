from app.core.logging import setup_logging

setup_logging()

import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pymongo.errors import PyMongoError


from app.api.health import router as health_router
from app.api.auth import router as auth_router
from app.api.ai import router as ai_router
from app.api.chat import router as chat_router
from app.api.documents import router as documents_router
from app.api.chunks import router as chunks_router
from app.api.embeddings import router as embeddings_router
from app.api.mongo_test import router as mongo_test_router
from app.api.system import router as system_router
from app.api.vector_store import router as vector_store_router
from app.api.rag import router as rag_router
from app.api.persona import router as persona_router
from app.api.guardrails import router as guardrails_router
from app.api.adaptive import router as adaptive_router
from app.api.flashcards import router as flashcards_router
from app.config import settings
from app.core.database import lifespan
from app.core.exceptions import motor_exception_handler, register_exception_handlers
from app.core.middleware import RequestLoggingMiddleware

logger = logging.getLogger(__name__)


def create_application() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        description="Backend API for the AI Study Assistant platform.",
        version=settings.APP_VERSION,
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # Middleware
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    application.add_middleware(RequestLoggingMiddleware)

    # Exception Handlers
    register_exception_handlers(application)
    application.add_exception_handler(PyMongoError, motor_exception_handler)

    # Routers
    application.include_router(health_router)
    application.include_router(auth_router)
    application.include_router(system_router)
    application.include_router(mongo_test_router)
    application.include_router(chat_router)
    application.include_router(documents_router)
    application.include_router(ai_router)
    application.include_router(embeddings_router)
    application.include_router(vector_store_router)
    application.include_router(rag_router)
    application.include_router(persona_router)
    application.include_router(guardrails_router)
    application.include_router(adaptive_router)
    application.include_router(chunks_router)
    application.include_router(flashcards_router)
    
    logger.info(
        "Application ready. name=%s version=%s debug=%s origins=%s",
        settings.APP_NAME,
        settings.APP_VERSION,
        settings.DEBUG,
        settings.ALLOWED_ORIGINS,
    )

    return application


app = create_application()