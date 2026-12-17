from fastapi import APIRouter
from datetime import datetime, timezone

router = APIRouter()

@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "APSRTC Smart Yatra Assistant",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "Not an official APSRTC product.",
    }
