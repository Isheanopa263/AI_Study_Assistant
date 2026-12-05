from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class PersonaType(str, Enum):
    SOCRATIC = "socratic"
    EXAM_CRAM = "exam_cram"
    FEYNMAN = "feynman"
    STRICT_EXAMINER = "strict_examiner"
    STUDY_BUDDY = "study_buddy"


class DifficultyLevel(str, Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class PersonaDefinition(BaseModel):
    id: PersonaType
    name: str
    description: str
    tone: str
    best_for: str
    example_interaction: str


class CompilePromptRequest(BaseModel):
    persona: PersonaType = Field(default=PersonaType.SOCRATIC, description="Target tutoring persona")
    difficulty: DifficultyLevel = Field(default=DifficultyLevel.INTERMEDIATE, description="Academic level")
    subject: Optional[str] = Field(default="General Studies", description="Subject matter or course title")
    custom_instructions: Optional[str] = Field(default=None, description="Additional custom rules from student")

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "persona": "socratic",
                "difficulty": "intermediate",
                "subject": "Organic Chemistry",
                "custom_instructions": "Focus on reaction mechanisms."
            }
        }
    )


class CompilePromptResponse(BaseModel):
    persona: PersonaType
    difficulty: DifficultyLevel
    subject: str
    compiled_system_prompt: str


class PersonaChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1)


class PersonaChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Student's message")
    conversation_history: List[PersonaChatMessage] = Field(
        default_factory=list,
        description="Prior message turns for conversational context"
    )
    persona: PersonaType = Field(default=PersonaType.SOCRATIC)
    difficulty: DifficultyLevel = Field(default=DifficultyLevel.INTERMEDIATE)
    subject: Optional[str] = Field(default="General Studies")
    custom_instructions: Optional[str] = Field(default=None)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "message": "Why is the mitochondria called the powerhouse of the cell?",
                "conversation_history": [],
                "persona": "feynman",
                "difficulty": "beginner",
                "subject": "Cell Biology"
            }
        }
    )


class PersonaChatResponse(BaseModel):
    answer: str
    persona: PersonaType
    difficulty: DifficultyLevel
    subject: str
    latency_ms: float