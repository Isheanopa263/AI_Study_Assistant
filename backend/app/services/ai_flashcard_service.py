"""
AI Flashcard Generation Service.
Extracts grounded, pedagogically structured flashcards from study vault document chunks
using Google Gemini Flash and stores them atomically in MongoDB.
"""

from datetime import datetime, timezone
import json
import logging
import re
import uuid
from typing import Dict, List, Optional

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
    """Service orchestrating AI-driven flashcard distillation from document chunks."""

    def __init__(self, db, ai_service, vector_store: VectorStoreService):
        self.db = db
        self.ai_service = ai_service
        self.vector_store = vector_store
        self.flashcard_service = FlashcardService(db)

    async def generate_cards_from_document(
        self, user_id: str, request: AIGenerateCardsRequest
    ) -> AIGenerateCardsResponse:
        """
        Retrieves document chunks, queries Gemini Flash with cognitive extraction prompts,
        parses the JSON response, and persists the generated flashcards into the deck.
        """
        # 1. Verify deck ownership
        deck = await self.flashcard_service.get_deck_by_id(user_id, request.deck_id)
        if not deck:
            raise ValueError(f"Deck '{request.deck_id}' not found or access denied.")

        # 2. Verify document ownership
        doc = await self.db.documents.find_one({"document_id": request.document_id, "user_id": user_id})
        if not doc:
            raise ValueError(f"Document '{request.document_id}' not found or access denied.")

        # 3. Retrieve document text chunks from vector store
        collection_name = f"user_{user_id}_documents"
        chunks = self.vector_store.get_document_chunks(collection_name, request.document_id)
        if not chunks:
            # Fallback: check if document text exists directly on document record
            raw_content = doc.get("content") or doc.get("extracted_text") or ""
            if not raw_content.strip():
                raise ValueError("No text content or chunks found for this document.")
            context_text = raw_content[:12000]
        else:
            # Sort by chunk_index and assemble text up to token budget (~12,000 characters)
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

        # 4. Construct pedagogical distillation prompt
        prompt = self._build_generation_prompt(
            context_text=context_text,
            max_cards=request.max_cards,
            focus_topic=request.focus_topic,
            document_title=doc.get("title", "Study Document"),
        )

        # 5. Execute Gemini Flash generation
        raw_json_str = await self._call_gemini_extraction(prompt)

        # 6. Parse and validate generated cards
        extracted_cards = self._parse_and_validate_cards(raw_json_str)
        if not extracted_cards:
            raise ValueError("Failed to extract valid flashcards from document content.")

        # 7. Batch persist flashcards into MongoDB
        now = datetime.now(timezone.utc)
        card_docs = []
        for item in extracted_cards[: request.max_cards]:
            card_id = f"card_{uuid.uuid4().hex[:16]}"
            card_docs.append(
                {
                    "card_id": card_id,
                    "deck_id": request.deck_id,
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
            # Sync parent deck metrics and add document_id to deck if not already present
            await self.flashcard_service.sync_deck_metrics(user_id, request.deck_id)
            await self.db.flashcard_decks.update_one(
                {"deck_id": request.deck_id, "user_id": user_id},
                {"$addToSet": {"document_ids": request.document_id}},
            )

        # 8. Convert to FlashcardResponse models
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
Your task is to analyze the following verified document excerpts and generate exactly {max_cards} high-yield flashcards for a student's spaced repetition study deck.

DOCUMENT TITLE: {document_title}
{topic_instruction}

STRICT PEDAGOGICAL RULES (SuperMemo Minimum Information Principle):
1. ATOMICITY: Each card must test exactly ONE discrete concept or fact. Never combine multiple questions into one.
2. ACTIVE RECALL: The 'front' must be a clear, direct question or problem. Avoid vague or trivial prompts.
3. CONCISE AUTHORITY: The 'back' must be the direct, definitive answer (1 to 3 sentences maximum).
4. SCAFFOLDED HINTS: Provide 1 or 2 progressive hints that guide memory recall without giving away the answer.
5. STRICT GROUNDING: Use ONLY facts directly supported by the context below. Do not invent external details.

DOCUMENT CONTEXT:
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
        """Invokes Google Gemini Flash to generate structured JSON output."""
        try:
            # Utilize existing Gemini Flash client from ai_service
            if hasattr(self.ai_service, "client") and hasattr(self.ai_service.client, "models"):
                response = await self.ai_service.client.models.generate_content(
                    model="gemini-1.5-flash",
                    contents=prompt,
                    config={"temperature": 0.2, "response_mime_type": "application/json"},
                )
                return response.text.strip()
            elif hasattr(self.ai_service, "chat"):
                # Fallback to general chat generation
                res = await self.ai_service.chat([{"role": "user", "content": prompt}])
                return res.strip()
            else:
                raise RuntimeError("No compatible LLM client found on ai_service.")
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