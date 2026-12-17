from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
import uuid

router = APIRouter()

_reminders: dict[str, list] = {}


class ReminderCreate(BaseModel):
    title: str
    body: Optional[str] = None
    remind_at: str  # ISO 8601
    reminder_type: str = "departure"


def create_reminder_record(
    session_id: str,
    title: str,
    body: Optional[str],
    remind_at: str,
    reminder_type: str = "departure",
) -> dict:
    reminder = {
        "id": str(uuid.uuid4())[:8],
        "session_id": session_id,
        "title": title,
        "body": body,
        "remind_at": remind_at,
        "reminder_type": reminder_type,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    _reminders.setdefault(session_id, []).append(reminder)
    return reminder


@router.get("/reminders")
async def list_reminders(session_id: str = "anonymous"):
    return {"reminders": _reminders.get(session_id, [])}


@router.post("/reminders")
async def create_reminder(body: ReminderCreate, session_id: str = "anonymous"):
    return create_reminder_record(session_id, body.title, body.body, body.remind_at, body.reminder_type)


@router.delete("/reminders/{reminder_id}")
async def delete_reminder(reminder_id: str, session_id: str = "anonymous"):
    items = _reminders.get(session_id, [])
    _reminders[session_id] = [r for r in items if r["id"] != reminder_id]
    return {"deleted": reminder_id}
