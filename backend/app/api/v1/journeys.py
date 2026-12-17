from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from app.agent.tools import SAMPLE_ROUTES, SAMPLE_STOPS, haversine
import math

router = APIRouter()


class JourneyPlanRequest(BaseModel):
    origin: str
    destination: str
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    dest_lat: Optional[float] = None
    dest_lng: Optional[float] = None
    max_walk_m: Optional[int] = 1000
    budget_inr: Optional[float] = None
    accessibility_needs: Optional[str] = None
    language: str = "en"


@router.post("/journeys/plan")
async def plan_journey(req: JourneyPlanRequest):
    matched_routes = []
    ol = req.origin.lower()
    dl = req.destination.lower()

    for route in SAMPLE_ROUTES:
        os = next((s for s in SAMPLE_STOPS if s["id"] == route["origin"]), {})
        ds = next((s for s in SAMPLE_STOPS if s["id"] == route["destination"]), {})
        origin_match = ol in os.get("name","").lower() or ol in os.get("city","").lower()
        dest_match = dl in ds.get("name","").lower() or dl in ds.get("city","").lower()

        if origin_match and dest_match:
            option = {
                "route_id": route["id"],
                "service_number": route["service_number"],
                "name": route["name"],
                "bus_type": route["bus_type"],
                "boarding_stop": os,
                "alighting_stop": ds,
                "distance_km": route["distance_km"],
                "duration_mins": route["duration_mins"],
                "fare_inr": route.get("fare_max_inr", route["fare_inr"]),
                "fare_min_inr": route.get("fare_min_inr"),
                "fare_max_inr": route.get("fare_max_inr"),
                "schedules": route.get("schedules", []),
                "frequency": route.get("frequency", "Regular"),
                "amenities": route.get("amenities", []),
                "within_budget": req.budget_inr is None or route.get("fare_max_inr", route["fare_inr"]) <= req.budget_inr,
                "tracking_available": True,
                "official_tracking_url": "https://apsrtclivetrack.com/#/",
                "data_source": route.get("fare_source", "SAMPLE DATA — APSRTC Schedule Database"),
            }
            if req.origin_lat and req.origin_lng:
                walk_dist = haversine(req.origin_lat, req.origin_lng, os["lat"], os["lng"])
                option["walk_to_boarding_m"] = round(walk_dist)
                option["walk_to_boarding_mins"] = round(walk_dist / 80)
                option["within_walk_limit"] = walk_dist <= (req.max_walk_m or 1000)

            matched_routes.append(option)

    return {
        "options": matched_routes,
        "total": len(matched_routes),
        "origin": req.origin,
        "destination": req.destination,
        "is_sample_data": True,
        "data_source": "SAMPLE DATA — not official APSRTC timetable",
        "disclaimer": "Journey options are based on sample data. Verify times and fares with official APSRTC sources.",
    }
