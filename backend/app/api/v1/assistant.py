"""
AI assistant chat endpoint for APSRTC Smart Yatra Assistant.
Exposes the Gemini agentic loop via POST /api/v1/assistant/chat
"""
from fastapi import APIRouter, Request
from pydantic import BaseModel
from typing import Optional, Any
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.agent.orchestrator import AgentOrchestrator

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)
orchestrator = AgentOrchestrator()


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []
    session_id: str = "anonymous"
    language: str = "en"
    context: dict[str, Any] = {}
    # context may include: passenger_location {lat, lng}, budget {total, spent}


class ChatResponse(BaseModel):
    response: str
    tool_steps: list[dict]
    language: str
    elapsed_s: float
    ai_provider: str
    fallback_reason: Optional[str] = None
    model: Optional[str] = None


@router.post("/assistant/chat", response_model=ChatResponse)
@limiter.limit("30/minute")
async def chat_with_assistant(request: Request, body: ChatRequest):
    """
    Send a message to the APSRTC Smart Yatra Assistant agent.
    The agent will select appropriate tools, execute them, and return a grounded response.
    Tool execution steps are returned for observability.
    """
    history_dicts = [{"role": m.role, "content": m.content} for m in body.history]
    result = await orchestrator.chat(
        message=body.message,
        history=history_dicts,
        context=body.context,
        session_id=body.session_id,
        language=body.language,
    )
    return ChatResponse(**result)


@router.get("/assistant/capabilities")
async def get_assistant_capabilities():
    """Return what the AI assistant can do and its current status."""
    from app.config import get_settings
    settings = get_settings()
    return {
        "available": settings.ai_available,
        "provider": "Google Gemini" if settings.ai_available else "Deterministic Fallback",
        "model": settings.gemini_model if settings.ai_available else "fallback",
        "tools": [
            {"name": "get_passenger_location", "description": "Uses your shared location"},
            {"name": "find_nearby_stops", "description": "Finds nearby bus stops"},
            {"name": "search_routes", "description": "Searches available routes from sample data"},
            {"name": "get_authorised_bus_status", "description": "Gets bus tracking status"},
            {"name": "open_official_tracking", "description": "Returns official APSRTC tracking link"},
            {"name": "calculate_journey_options", "description": "Calculates distances and fares"},
            {"name": "check_personal_travel_budget", "description": "Checks your budget"},
            {"name": "search_accessibility_guidance", "description": "Searches accessibility help"},
            {"name": "create_journey_reminder", "description": "Creates departure reminders"},
            {"name": "get_integration_status", "description": "Reports service availability"},
        ],
        "supported_languages": ["en", "hi", "te", "ta", "kn", "ml"],
        "max_history_messages": 10,
    }
