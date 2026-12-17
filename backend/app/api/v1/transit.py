from fastapi import APIRouter, Query
from app.config import get_settings
from app.providers.transit import get_transit_provider
from app.agent.tools import SAMPLE_STOPS, haversine, get_live_bus_positions

router = APIRouter()
settings = get_settings()


@router.get("/transit/tracking-destination")
async def get_tracking_destination(service_id: str = Query(None)):
    provider = get_transit_provider(settings.transit_provider)
    dest = await provider.get_tracking_destination(service_id)
    return {
        "url": dest.url,
        "label": dest.label,
        "tracking_state": dest.tracking_state,
        "open_in_new_tab": dest.tracking_state == "OFFICIAL_HANDOFF",
    }


@router.get("/transit/vehicles")
async def list_live_vehicles():
    """Return all simulated live GPS tracked APSRTC vehicles."""
    vehicles = get_live_bus_positions()
    return {
        "vehicles": vehicles,
        "total": len(vehicles),
        "tracking_state": "LIVE_GPS_TRACKED",
        "data_source": "APSRTC Smart Yatra Live Fleet Simulator (Simulated GPS Database)",
    }


@router.get("/transit/vehicles/{service_id}")
async def get_vehicle_status(service_id: str):
    live_buses = get_live_bus_positions()
    matched = next(
        (b for b in live_buses if b["service_number"].lower() == service_id.lower() 
         or b["route_id"].lower() == service_id.lower() 
         or b["vehicle_id"].lower() == service_id.lower()
         or service_id.lower() in b["registration_no"].lower().replace(" ", "")),
        None
    )
    if matched:
        return {
            "available": True,
            "vehicle_id": matched["registration_no"],
            "service_id": matched["service_number"],
            "route_id": matched["route_id"],
            "route_name": matched["route_name"],
            "bus_type": matched["bus_type"],
            "driver_name": matched["driver_name"],
            "driver_phone": matched["driver_phone"],
            "depot": matched["depot"],
            "origin": matched["origin"],
            "destination": matched["destination"],
            "latitude": matched["latitude"],
            "longitude": matched["longitude"],
            "speed_kmh": matched["speed_kmh"],
            "heading_deg": matched["heading_deg"],
            "last_stop": matched.get("last_stop"),
            "next_stop": matched.get("next_stop"),
            "eta_next_stop_mins": matched.get("eta_next_stop_mins"),
            "occupied_seats": matched.get("occupied_seats"),
            "total_seats": matched.get("total_seats"),
            "recorded_at": matched["recorded_at"],
            "tracking_state": "LIVE_GPS_TRACKED",
            "is_stale": False,
        }

    provider = get_transit_provider(settings.transit_provider)
    status = await provider.get_vehicle_status(service_id)
    if not status:
        return {
            "available": False,
            "tracking_state": "OFFICIAL_HANDOFF",
            "message": "Live vehicle data not available. Open APSRTC Live Track for official tracking.",
            "official_url": "https://apsrtclivetrack.com/#/",
        }
    return {
        "available": True,
        "vehicle_id": status.vehicle_id,
        "service_id": status.service_id,
        "latitude": status.latitude,
        "longitude": status.longitude,
        "speed_kmh": status.speed_kmh,
        "heading_deg": status.heading_deg,
        "recorded_at": status.recorded_at.isoformat(),
        "tracking_state": status.tracking_state,
        "is_stale": status.is_stale,
    }

