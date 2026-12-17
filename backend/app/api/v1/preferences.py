from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

router = APIRouter()

_prefs: dict[str, dict] = {}


class PreferencesUpdate(BaseModel):
    language: str = "en"
    max_walk_m: int = 1000
    font_size: str = "medium"
    reduced_motion: bool = False
    high_contrast: bool = False
    voice_input: bool = False
    screen_reader: bool = False
    wheelchair_access: bool = False
    senior_citizen: bool = False
    budget_inr: float = 500.0


@router.get("/preferences")
async def get_preferences(session_id: str = "anonymous"):
    return _prefs.get(session_id, PreferencesUpdate().model_dump())


@router.put("/preferences")
async def update_preferences(body: PreferencesUpdate, session_id: str = "anonymous"):
    _prefs[session_id] = body.model_dump()
    return _prefs[session_id]
