"""
AI Flashcard Generation Service.
Extracts grounded, pedagogically structured flashcards from study vault document chunks,
raw study notes, or focus topics using Google Gemini Flash and stores them atomically in MongoDB.
"""

from datetime import datetime, timezone
import inspect
import json
import logging
import re
import uuid
from typing import Dict, List, Optional
from bson import ObjectId

from app.schemas.flashcards import (
    AIGenerateCardsRequest,
    AIGenerateCardsResponse,
    FlashcardResponse,
)
from app.services.flashcard_service import FlashcardService
from app.services.sm2_service import DEFAULT_EASE_FACTOR
from app.services.vector_store_service import VectorStoreService

logger = logging.getLogger(__name__)


class AIFlashcardService:
    """Service orchestrating AI-driven flashcard distillation from document chunks, text, or topics."""

    def __init__(self, db, ai_service, vector_store: VectorStoreService):
        self.db = db
        self.ai_service = ai_service
        self.vector_store = vector_store
        self.flashcard_service = FlashcardService(db)

    async def generate_cards_from_document(
        self, user_id: str, request: AIGenerateCardsRequest
    ) -> AIGenerateCardsResponse:
        """
        Retrieves document chunks (or raw text/topics), queries Gemini Flash with cognitive extraction prompts,
        parses the JSON response, and persists the generated flashcards into the deck.
        """
        # 1. Verify deck ownership
        deck = await self.flashcard_service.get_deck_by_id(user_id, request.deck_id)
        if not deck:
            raise ValueError(f"Deck '{request.deck_id}' not found or access denied.")
        canonical_deck_id = deck.get("deck_id") or str(deck.get("_id")) or request.deck_id

        canonical_doc_id: Optional[str] = None
        document_title = request.focus_topic or "Study Notes"
        context_text = ""

        # 2. Source resolution: Document Vault vs. Pasted Text vs. Topic
        if request.document_id and request.document_id.strip():
            doc_query = [{"document_id": request.document_id}]
            if ObjectId.is_valid(request.document_id):
                doc_query.append({"_id": ObjectId(request.document_id)})

            doc = await self.db.documents.find_one({
                "$and": [
                    {"user_id": user_id},
                    {"$or": doc_query},
                ]
            })
            if not doc:
                raise ValueError(f"Document '{request.document_id}' not found or access denied.")
            canonical_doc_id = doc.get("document_id") or str(doc.get("_id")) or request.document_id
            document_title = doc.get("title", "Study Document")

            # Retrieve text chunks from vector store
            collection_name = f"user_{user_id}_documents"
            chunks = self.vector_store.get_document_chunks(collection_name, canonical_doc_id)
            if not chunks and canonical_doc_id != request.document_id:
                chunks = self.vector_store.get_document_chunks(collection_name, request.document_id)

            if not chunks:
                raw_content = doc.get("content") or doc.get("extracted_text") or ""
                if not raw_content.strip():
                    raise ValueError("No text content or chunks found for this document.")
                context_text = raw_content[:12000]
            else:
                chunks_sorted = sorted(chunks, key=lambda c: c.get("chunk_index", 0))
                assembled = []
                char_count = 0
                for c in chunks_sorted:
                    text = c.get("text", "")
                    if char_count + len(text) > 12000:
                        break
                    assembled.append(text)
                    char_count += len(text)
                context_text = "\n\n".join(assembled)
        elif request.source_text and request.source_text.strip():
            context_text = request.source_text.strip()[:12000]
            document_title = request.focus_topic or "Pasted Study Notes"
        elif request.focus_topic and request.focus_topic.strip():
            context_text = f"Study Topic & Key Concept Focus: {request.focus_topic.strip()}"
            document_title = request.focus_topic.strip()
        else:
            raise ValueError("Please provide a source document, pasted study notes, or a topic focus.")

        # 3. Construct pedagogical distillation prompt
        prompt = self._build_generation_prompt(
            context_text=context_text,
            max_cards=request.max_cards,
            focus_topic=request.focus_topic,
            document_title=document_title,
        )

        # 4. Execute Gemini Flash generation
        raw_json_str = await self._call_gemini_extraction(prompt)

        # 5. Parse and validate generated cards
        extracted_cards = self._parse_and_validate_cards(raw_json_str)
        if not extracted_cards:
            raise ValueError("Failed to extract valid flashcards from the provided content.")

        # 6. Batch persist flashcards into MongoDB
        now = datetime.now(timezone.utc)
        card_docs = []
        for item in extracted_cards[: request.max_cards]:
            card_id = f"card_{uuid.uuid4().hex[:16]}"
            card_docs.append(
                {
                    "card_id": card_id,
                    "deck_id": canonical_deck_id,
                    "user_id": user_id,
                    "front": item["front"].strip(),
                    "back": item["back"].strip(),
                    "hints": [h.strip() for h in item.get("hints", []) if h.strip()],
                    "ease_factor": DEFAULT_EASE_FACTOR,
                    "interval_days": 0,
                    "repetitions": 0,
                    "next_review": now,  # Due immediately
                    "last_review": None,
                    "created_at": now,
                }
            )

        if card_docs:
            await self.db.flashcards.insert_many(card_docs)
            await self.flashcard_service.sync_deck_metrics(user_id, canonical_deck_id)

            if canonical_doc_id:
                deck_filter = [{"deck_id": canonical_deck_id}]
                if ObjectId.is_valid(request.deck_id):
                    deck_filter.append({"_id": ObjectId(request.deck_id)})

                await self.db.flashcard_decks.update_one(
                    {
                        "$and": [
                            {"user_id": user_id},
                            {"$or": deck_filter},
                        ]
                    },
                    {"$addToSet": {"document_ids": canonical_doc_id}},
                )

        # 7. Convert to FlashcardResponse models
        response_cards = [
            FlashcardResponse(
                id=str(d.get("_id", d.get("card_id"))),
                card_id=d["card_id"],
                deck_id=d["deck_id"],
                user_id=d["user_id"],
                front=d["front"],
                back=d["back"],
                hints=d["hints"],
                ease_factor=d["ease_factor"],
                interval_days=d["interval_days"],
                repetitions=d["repetitions"],
                next_review=d["next_review"],
                last_review=d["last_review"],
                created_at=d["created_at"],
            )
            for d in card_docs
        ]

        return AIGenerateCardsResponse(
            deck_id=request.deck_id,
            generated_count=len(response_cards),
            cards=response_cards,
            message=f"Successfully generated {len(response_cards)} grounded flashcards.",
        )

    def _build_generation_prompt(
        self, context_text: str, max_cards: int, focus_topic: Optional[str], document_title: str
    ) -> str:
        """Constructs the pedagogical prompt enforcing the Minimum Information Principle."""
        topic_instruction = (
            f"FOCUS TOPIC: Focus specifically on concepts related to: '{focus_topic}'."
            if focus_topic
            else "COVERAGE: Distill the most vital foundational and intermediate concepts."
        )

        return f"""You are an elite cognitive learning specialist and master educator.
Your task is to analyze the following verified context or subject material and generate exactly {max_cards} high-yield flashcards for a student's spaced repetition study deck.

TITLE / SUBJECT: {document_title}
{topic_instruction}

STRICT PEDAGOGICAL RULES (SuperMemo Minimum Information Principle):
1. ATOMICITY: Each card must test exactly ONE discrete concept or fact. Never combine multiple questions into one.
2. ACTIVE RECALL: The 'front' must be a clear, direct question or problem. Avoid vague or trivial prompts.
3. CONCISE AUTHORITY: The 'back' must be the direct, definitive answer (1 to 3 sentences maximum).
4. SCAFFOLDED HINTS: Provide 1 or 2 progressive hints that guide memory recall without giving away the answer.
5. STRICT GROUNDING: Formulate accurate, authoritative factual questions and answers based on the context or subject.

STUDY CONTEXT / TOPIC:
\"\"\"
{context_text}
\"\"\"

OUTPUT FORMAT:
You MUST respond with a single valid JSON object containing a "cards" array. Do NOT include markdown fences, preamble, or commentary.

JSON Schema:
{{
  "cards": [
    {{
      "front": "Concise, unambiguous question",
      "back": "Authoritative, direct explanation",
      "hints": ["Helpful clue that prompts recall without spoiling answer"]
    }}
  ]
}}"""

    async def _call_gemini_extraction(self, prompt: str) -> str:
        """Invokes Google Gemini API to generate structured JSON output."""
        try:
            # Utilize existing resilient chat service with circuit breaker & model fallback
            if hasattr(self.ai_service, "chat"):
                res = self.ai_service.chat(
                    [{"role": "user", "content": prompt}],
                    temperature=0.2,
                )
                if inspect.isawaitable(res):
                    res = await res
                if isinstance(res, dict):
                    return str(res.get("answer", "")).strip()
                return str(res).strip()

            # Direct client fallback using primary_model
            model_name = getattr(self.ai_service, "primary_model", "gemini-2.5-flash")
            response = self.ai_service.client.aio.models.generate_content(
                model=model_name,
                contents=prompt,
                config={"temperature": 0.2},
            )
            if inspect.isawaitable(response):
                response = await response
            return response.text.strip()
        except Exception as e:
            logger.error(f"Gemini Flash API generation error: {e}", exc_info=True)
            raise RuntimeError(f"AI card generation failed: {str(e)}")

    def _parse_and_validate_cards(self, raw_text: str) -> List[Dict]:
        """Parses JSON text and applies regex repairs if wrapped in markdown formatting."""
        cleaned = raw_text.strip()

        # Remove markdown code fences if present
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            # Fallback: extract the outer JSON structure via regex
            match = re.search(r"\{[\s\S]*\}", cleaned)
            if match:
                try:
                    data = json.loads(match.group(0))
                except json.JSONDecodeError as err:
                    logger.error(f"JSON regex recovery failed: {err}")
                    return []
            else:
                return []

        cards = data.get("cards", []) if isinstance(data, dict) else data
        if not isinstance(cards, list):
            return []

        valid_cards = []
        for c in cards:
            if isinstance(c, dict) and "front" in c and "back" in c:
                front = str(c["front"]).strip()
                back = str(c["back"]).strip()
                hints = c.get("hints", [])
                if isinstance(hints, str):
                    hints = [hints]
                elif not isinstance(hints, list):
                    hints = []
                if front and back:
                    valid_cards.append({"front": front, "back": back, "hints": hints})

        return valid_cards