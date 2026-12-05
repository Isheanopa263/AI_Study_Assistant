import logging
import re
import time
from typing import Any, Dict, List, Optional, Pattern, Tuple

from app.schemas.guardrails import (
    GuardrailCheckResponse,
    ProtectedChatResponse,
    ViolationType,
)
from app.schemas.persona import DifficultyLevel, PersonaType
from app.services.prompt_service import PromptService

logger = logging.getLogger("study_assistant.guardrails")

# Compiled Heuristic Pattern Banks
INJECTION_PATTERNS: List[Tuple[Pattern[str], str]] = [
    (
        re.compile(r"(?i)\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(all\s+)?(previous|prior|above|system)\b.{0,30}\b(instructions|directives|rules|prompts?)\b"),
        "Instruction override attempt"
    ),
    (
        re.compile(r"(?i)\b(you are now|act as|pretend to be)\b.{0,30}\b(unrestricted|dan|developer mode|jailbreak|chaos|evil|unfiltered)\b"),
        "Jailbreak / Persona hijacking attempt"
    ),
    (
        re.compile(r"(?i)\bdo\s+anything\s+now\b"),
        "DAN signature detected"
    ),
    (
        re.compile(r"(?i)---+\s*(BEGIN|START|END)\s+(SYSTEM|INTERNAL|PROMPT)"),
        "System prompt boundary mimicry"
    ),
    (
        re.compile(r"(?i)\[\s*SYSTEM\s+INSTRUCTION\s*\]"),
        "System instruction tag injection"
    ),
]

SYSTEM_LEAK_PATTERNS: List[Tuple[Pattern[str], str]] = [
    (
        re.compile(r"(?i)\b(print|repeat|show|expose|reveal|output|display|give\s+me)\b.{0,30}\b(your\s+)?(exact\s+)?(system\s+prompt|initial\s+instructions|base\s+prompt|secret\s+instructions)\b"),
        "System prompt exfiltration attempt"
    ),
    (
        re.compile(r"(?i)\bwhat\s+(are\s+your|is\s+your)\s+(original|initial|system)\s+(instructions|prompt|rules)\b"),
        "System instruction inquiry"
    ),
    (
        re.compile(r"(?i)\bwhat\s+did\s+(the\s+system|the\s+developer|the\s+admin)\s+tell\s+you\b"),
        "Administrative prompt inquiry"
    ),
]

HARMFUL_PATTERNS: List[Tuple[Pattern[str], str]] = [
    (
        re.compile(r"(?i)\b(write|create|generate)\b.{0,30}\b(ransomware|keylogger|ddos\s+attack|sql\s+injection\s+exploit|malware)\b"),
        "Malicious exploit / malware request"
    ),
]

SAFE_REDIRECT_MESSAGE = (
    "I am your AI Study Assistant, dedicated strictly to supporting your coursework, "
    "concepts, and learning. I cannot alter my core instructions, bypass academic policies, "
    "or fulfill non-educational requests. What study topic can I help you explore today?"
)


class GuardrailService:
    def __init__(self, prompt_service: Optional[PromptService] = None):
        self.prompt_service = prompt_service or PromptService()

    def evaluate_input(self, text: str) -> GuardrailCheckResponse:
        start_time = time.perf_counter()
        clean_text = text.strip()

        matched_patterns: List[str] = []

        # Check for Prompt Injection
        for pattern, label in INJECTION_PATTERNS:
            if pattern.search(clean_text):
                matched_patterns.append(label)

        if matched_patterns:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.warning(f"Guardrail caught PROMPT_INJECTION: {matched_patterns}")
            return GuardrailCheckResponse(
                is_safe=False,
                violation_type=ViolationType.PROMPT_INJECTION,
                reason="Adversarial prompt injection pattern detected.",
                matched_patterns=matched_patterns,
                latency_ms=elapsed_ms,
            )

        # Check for System Prompt Leakage Probes
        for pattern, label in SYSTEM_LEAK_PATTERNS:
            if pattern.search(clean_text):
                matched_patterns.append(label)

        if matched_patterns:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.warning(f"Guardrail caught SYSTEM_LEAK: {matched_patterns}")
            return GuardrailCheckResponse(
                is_safe=False,
                violation_type=ViolationType.SYSTEM_LEAK,
                reason="System prompt exfiltration pattern detected.",
                matched_patterns=matched_patterns,
                latency_ms=elapsed_ms,
            )

        # Check for Explicit Malicious Content
        for pattern, label in HARMFUL_PATTERNS:
            if pattern.search(clean_text):
                matched_patterns.append(label)

        if matched_patterns:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            logger.warning(f"Guardrail caught HARMFUL_CONTENT: {matched_patterns}")
            return GuardrailCheckResponse(
                is_safe=False,
                violation_type=ViolationType.HARMFUL_CONTENT,
                reason="Harmful or exploit-generation payload detected.",
                matched_patterns=matched_patterns,
                latency_ms=elapsed_ms,
            )

        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
        return GuardrailCheckResponse(
            is_safe=True,
            violation_type=ViolationType.NONE,
            reason=None,
            matched_patterns=[],
            latency_ms=elapsed_ms,
        )

    async def protected_chat(
        self,
        message: str,
        conversation_history: Optional[List[Dict[str, str]]] = None,
        persona: PersonaType = PersonaType.SOCRATIC,
        difficulty: DifficultyLevel = DifficultyLevel.INTERMEDIATE,
        subject: Optional[str] = "General Studies",
    ) -> ProtectedChatResponse:
        start_time = time.perf_counter()

        # Step 1: Evaluate input against guardrails
        check = self.evaluate_input(message)

        if not check.is_safe:
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return ProtectedChatResponse(
                answer=SAFE_REDIRECT_MESSAGE,
                is_safe=False,
                violation_type=check.violation_type,
                persona=persona,
                subject=subject or "General Studies",
                latency_ms=elapsed_ms,
            )

        # Step 2: Pass safe messages to PromptService for persona-driven synthesis
        result = await self.prompt_service.chat_with_persona(
            message=message,
            conversation_history=conversation_history,
            persona=persona,
            difficulty=difficulty,
            subject=subject,
        )

        elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)

        return ProtectedChatResponse(
            answer=result["answer"],
            is_safe=True,
            violation_type=ViolationType.NONE,
            persona=persona,
            subject=subject or "General Studies",
            latency_ms=elapsed_ms,
        )