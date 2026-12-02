import logging
import time
from typing import Any, Dict, List, Optional

from app.schemas.rag import RAGQueryResponse, RAGSourceChunk
from app.services.ai_service import AIService
from app.services.embedding_service import EmbeddingService
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger("study_assistant.rag")

STRICT_SYSTEM_INSTRUCTION = """You are an expert AI Study Assistant.
Your task is to answer the student's question accurately and concisely using ONLY the provided Study Material Context below.

Rules:
1. Ground your answer strictly in the provided facts.
2. If the provided context does not contain enough information to answer the question, state: "The provided study materials do not contain sufficient information to answer this question." Do not attempt to fabricate or guess facts.
3. When referencing facts, naturally cite the source chunk identifier (e.g., [Source: chunk_id]).
4. Maintain an encouraging, educational tone."""

OPEN_SYSTEM_INSTRUCTION = """You are an expert AI Study Assistant.
Answer the student's question by prioritizing the provided Study Material Context below. If the provided context is insufficient, you may supplement with your general educational knowledge, but clearly distinguish between what comes from the study materials and what is general background knowledge."""


class RAGService:
    def __init__(
        self,
        vector_store_service: VectorStoreService,
        embeddings_service: EmbeddingService,
        ai_service: AIService,
    ):
        self.vector_store_service = vector_store_service
        self.embeddings_service = embeddings_service
        self.ai_service = ai_service

    def build_context_prompt(self, query: str, source_chunks: List[RAGSourceChunk]) -> str:
        """
        Formats retrieved vector chunks into an isolated context block.
        """
        if not source_chunks:
            return f"--- NO RELEVANT STUDY CONTEXT FOUND ---\n\nStudent Question: {query}"

        context_blocks: List[str] = []
        for idx, chunk in enumerate(source_chunks, 1):
            meta_str = f" | Metadata: {chunk.metadata}" if chunk.metadata else ""
            block = (
                f"[Source {idx} - ID: {chunk.id} (Relevance: {chunk.score:.2f}){meta_str}]\n"
                f"{chunk.text}"
            )
            context_blocks.append(block)

        joined_context = "\n\n".join(context_blocks)
        return (
            f"--- BEGIN STUDY MATERIAL CONTEXT ---\n"
            f"{joined_context}\n"
            f"--- END STUDY MATERIAL CONTEXT ---\n\n"
            f"Student Question: {query}"
        )

    async def answer_query(
        self,
        collection_name: str,
        query: str,
        top_k: int = 3,
        min_score: float = 0.4,
        filter_metadata: Optional[Dict[str, Any]] = None,
        strict_mode: bool = True,
    ) -> RAGQueryResponse:
        start_time = time.perf_counter()

        # Step 1: Retrieve relevant vector chunks
        search_res = await self.vector_store_service.search_collection(
            collection_name=collection_name,
            query=query,
            top_k=top_k,
            min_score=min_score,
            filter_metadata=filter_metadata,
            embeddings_service=self.embeddings_service,
        )

        sources: List[RAGSourceChunk] = [
            RAGSourceChunk(
                id=r.id,
                text=r.text,
                score=r.score,
                metadata=r.metadata,
            )
            for r in search_res.results
        ]

        # Step 2: Handle empty context under strict mode without calling the LLM
        if not sources and strict_mode:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return RAGQueryResponse(
                query=query,
                answer="The provided study materials do not contain sufficient information to answer this question.",
                collection_name=collection_name,
                sources=[],
                context_chunks_used=0,
                strict_mode=strict_mode,
                latency_ms=elapsed_ms,
            )

        # Step 3: Construct Grounded Context Prompt
        system_instruction = STRICT_SYSTEM_INSTRUCTION if strict_mode else OPEN_SYSTEM_INSTRUCTION
        user_prompt = self.build_context_prompt(query, sources)

        # Step 4: Generate LLM synthesis via AIService.chat
        llm_response = await self.ai_service.chat(
            messages=[{"role": "user", "content": user_prompt}],
            system_instruction=system_instruction,
        )

        if isinstance(llm_response, dict):
            answer_text = llm_response.get("answer") or llm_response.get("content") or ""
        else:
            answer_text = str(llm_response)

        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return RAGQueryResponse(
            query=query,
            answer=answer_text,
            collection_name=collection_name,
            sources=sources,
            context_chunks_used=len(sources),
            strict_mode=strict_mode,
            latency_ms=elapsed_ms,
        )