import pytest
from httpx import AsyncClient
from app.schemas.persona import DifficultyLevel, PersonaType
from app.services.ai_service import AIService
from app.services.prompt_service import PromptService


@pytest.fixture
def prompt_service():
    return PromptService()


def test_persona_catalog_completeness(prompt_service: PromptService):
    catalog = prompt_service.get_catalog()
    assert len(catalog) == 5
    ids = [p.id for p in catalog]
    assert PersonaType.SOCRATIC in ids
    assert PersonaType.EXAM_CRAM in ids
    assert PersonaType.FEYNMAN in ids
    assert PersonaType.STRICT_EXAMINER in ids
    assert PersonaType.STUDY_BUDDY in ids


def test_compile_prompt_socratic_contains_rules(prompt_service: PromptService):
    prompt = prompt_service.compile_system_prompt(
        persona=PersonaType.SOCRATIC,
        difficulty=DifficultyLevel.INTERMEDIATE,
        subject="Discrete Mathematics"
    )
    assert "Socratic Tutor" in prompt
    assert "NEVER give the student direct answers" in prompt
    assert "Discrete Mathematics" in prompt
    assert "Undergraduate / College Student" in prompt


def test_compile_prompt_feynman_beginner(prompt_service: PromptService):
    prompt = prompt_service.compile_system_prompt(
        persona=PersonaType.FEYNMAN,
        difficulty=DifficultyLevel.BEGINNER,
        subject="Quantum Mechanics",
        custom_instructions="Focus on wave-particle duality."
    )
    assert "Feynman Technique" in prompt
    assert "10-year-old" in prompt
    assert "Absolute Beginner" in prompt
    assert "Focus on wave-particle duality." in prompt


@pytest.mark.asyncio
async def test_api_list_personas(client: AsyncClient, auth_headers: dict):
    res = await client.get("/api/personas", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert len(data) == 5
    assert any(p["id"] == "socratic" for p in data)


@pytest.mark.asyncio
async def test_api_get_single_persona(client: AsyncClient, auth_headers: dict):
    res = await client.get("/api/personas/feynman", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["name"] == "Feynman Explainer"


@pytest.mark.asyncio
async def test_api_compile_preview(client: AsyncClient, auth_headers: dict):
    res = await client.post(
        "/api/personas/compile",
        headers=auth_headers,
        json={
            "persona": "exam_cram",
            "difficulty": "advanced",
            "subject": "Biochemistry"
        }
    )
    assert res.status_code == 200
    data = res.json()
    assert "Exam Preparation Coach" in data["compiled_system_prompt"]
    assert "Biochemistry" in data["compiled_system_prompt"]


@pytest.mark.asyncio
async def test_api_persona_chat_mocked(client: AsyncClient, auth_headers: dict, monkeypatch):
    async def mock_chat(self, messages, system_instruction=None, **kwargs):
        assert "Socratic Tutor" in system_instruction
        return "What do you think happens if the base case in recursion is omitted?"

    monkeypatch.setattr(AIService, "chat", mock_chat)

    res = await client.post(
        "/api/personas/chat",
        headers=auth_headers,
        json={
            "message": "Why does my recursive function cause a stack overflow?",
            "persona": "socratic",
            "difficulty": "intermediate",
            "subject": "Data Structures"
        }
    )

    assert res.status_code == 200
    data = res.json()
    assert data["persona"] == "socratic"
    assert "base case" in data["answer"]
    assert "latency_ms" in data