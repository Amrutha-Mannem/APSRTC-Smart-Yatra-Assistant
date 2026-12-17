from fastapi import APIRouter
from app.config import get_settings
from app.agent.tools import SAMPLE_ROUTES, SAMPLE_STOPS
from app.providers.transit import get_transit_provider

router = APIRouter()
settings = get_settings()


@router.get("/integrations/status")
async def get_integration_status():
    provider = get_transit_provider(settings.transit_provider)
    return {
        "ai_assistant": {
            "available": settings.ai_available,
            "provider": "Google Gemini" if settings.ai_available else "Deterministic Fallback",
            "model": settings.gemini_model if settings.ai_available else None,
            "note": "" if settings.ai_available else "Set GEMINI_API_KEY to enable full AI features.",
        },
        "apsrtc_live_tracking": {
            "available": False,
            "status": "OFFICIAL_HANDOFF",
            "official_url": "https://apsrtclivetrack.com/#/",
            "reservation_url": "http://www.apsrtconline.in",
            "note": "No public APSRTC API. Use the official APSRTC Live Track website for real bus positions.",
        },
        "transit_provider": provider.get_capability_summary(),
        "route_data": {
            "available": True,
            "status": "SAMPLE_DATA",
            "routes_count": len(SAMPLE_ROUTES),
            "stops_count": len(SAMPLE_STOPS),
            "note": "Sample data only. Not official APSRTC timetable.",
        },
        "map_tiles": {
            "available": True,
            "provider": "OpenStreetMap",
            "attribution": settings.map_attribution,
        },
    }
