"""
Emergency Safety Alert / Dead-Man Switch API.
Protects passengers during transit by verifying arrival by expected arrival time,
and escalating with live GPS coordinates to emergency contacts if not confirmed.
"""
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timezone, timedelta
import uuid

router = APIRouter()

# In-memory safety trip store
_safety_trips: dict[str, dict] = {}


class SafetyTripCreate(BaseModel):
    session_id: str = "anonymous"
    passenger_name: str = Field(..., description="Passenger's full name")
    emergency_contact_name: str = Field(..., description="Name of emergency contact person")
    emergency_contact_phone: str = Field(..., description="Emergency contact mobile number")
    emergency_contact_email: Optional[str] = None
    origin: str
    destination: str
    bus_service_number: Optional[str] = "APSRTC Express"
    departure_time: Optional[str] = None
    expected_arrival_time: str = Field(..., description="ISO 8601 expected arrival time")
    grace_period_mins: int = Field(60, description="Grace period before escalation (e.g. 60 mins or 1 for demo test)")
    current_lat: Optional[float] = None
    current_lng: Optional[float] = None


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float
    accuracy_m: Optional[float] = None


def generate_emergency_message(trip: dict) -> str:
    lat = trip.get("last_known_lat")
    lng = trip.get("last_known_lng")
    maps_link = f"https://maps.google.com/?q={lat},{lng}" if lat and lng else "GPS Location unavailable"
    bus_info = trip.get("bus_service_number") or "APSRTC Bus"

    return (
        f"🚨 EMERGENCY ALERT — PASSENGER SAFETY NOTICE 🚨\n\n"
        f"This is an automated emergency notification from APSRTC Smart Yatra Assistant.\n\n"
        f"Passenger: {trip['passenger_name']}\n"
        f"Route: {trip['origin']} to {trip['destination']}\n"
        f"Bus / Service: {bus_info}\n"
        f"Scheduled Arrival: {trip['expected_arrival_time']}\n"
        f"Status: Passenger has NOT checked in or confirmed arrival within {trip['grace_period_mins']} minutes of expected arrival time.\n\n"
        f"📍 Last Known Live GPS Location:\n{maps_link}\n\n"
        f"Please contact the passenger immediately at their phone or reach out to APSRTC Control Room / Police if unreachable:\n"
        f"- Police / National Emergency: 112\n"
        f"- APSRTC 24x7 Customer Helpdesk: 1800-200-2000 / 0866-2570005\n"
        f"- AP Women Safety Disha Helpline: 1091 / 181"
    )


@router.post("/safety/trip")
async def create_safety_trip(body: SafetyTripCreate):
    """Register an active journey with an emergency contact and expected arrival."""
    trip_id = f"SAFE-{uuid.uuid4().hex[:8].upper()}"
    now_iso = datetime.now(timezone.utc).isoformat()

    trip = {
        "id": trip_id,
        "session_id": body.session_id,
        "passenger_name": body.passenger_name.strip(),
        "emergency_contact_name": body.emergency_contact_name.strip(),
        "emergency_contact_phone": body.emergency_contact_phone.strip(),
        "emergency_contact_email": body.emergency_contact_email,
        "origin": body.origin.strip(),
        "destination": body.destination.strip(),
        "bus_service_number": body.bus_service_number or "APSRTC Express",
        "departure_time": body.departure_time or now_iso,
        "expected_arrival_time": body.expected_arrival_time,
        "grace_period_mins": body.grace_period_mins,
        "status": "IN_TRANSIT",
        "last_known_lat": body.current_lat or 16.5062,
        "last_known_lng": body.current_lng or 80.6480,
        "created_at": now_iso,
        "checked_in_at": None,
        "alert_dispatched_at": None,
        "alert_message": None,
    }
    _safety_trips[trip_id] = trip
    return trip


@router.get("/safety/trips")
async def list_safety_trips(session_id: str = Query("anonymous")):
    """Get all safety trips for the current session."""
    trips = [t for t in _safety_trips.values() if t["session_id"] == session_id]
    return {"trips": trips, "total": len(trips)}


@router.get("/safety/trip/{trip_id}")
async def get_safety_trip(trip_id: str):
    """Get status and details of a safety trip."""
    trip = _safety_trips.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Safety trip not found")
    return trip


@router.post("/safety/trip/{trip_id}/check-in")
async def check_in_safe(trip_id: str):
    """Passenger confirms they have safely arrived at their destination."""
    trip = _safety_trips.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Safety trip not found")

    trip["status"] = "SAFELY_ARRIVED"
    trip["checked_in_at"] = datetime.now(timezone.utc).isoformat()
    return {
        "message": "Safe arrival confirmed! Emergency alert cancelled.",
        "trip": trip
    }


@router.post("/safety/trip/{trip_id}/update-location")
async def update_safety_location(trip_id: str, loc: LocationUpdate):
    """Update passenger's live GPS coordinates during the trip."""
    trip = _safety_trips.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Safety trip not found")

    trip["last_known_lat"] = loc.latitude
    trip["last_known_lng"] = loc.longitude
    return {"status": "updated", "latitude": loc.latitude, "longitude": loc.longitude}


@router.post("/safety/trip/{trip_id}/trigger-emergency")
async def trigger_emergency_alert(trip_id: str):
    """
    Trigger emergency escalation: generates dispatch notification with live GPS coordinates,
    travel details, and pre-formatted SMS/WhatsApp link for the emergency contact.
    """
    trip = _safety_trips.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Safety trip not found")

    trip["status"] = "EMERGENCY_DISPATCHED"
    trip["alert_dispatched_at"] = datetime.now(timezone.utc).isoformat()
    alert_msg = generate_emergency_message(trip)
    trip["alert_message"] = alert_msg

    # Clean phone number for WhatsApp link
    clean_phone = "".join(ch for ch in trip["emergency_contact_phone"] if ch.isdigit())
    if len(clean_phone) == 10:
        clean_phone = f"91{clean_phone}"

    return {
        "status": "EMERGENCY_DISPATCHED",
        "emergency_contact": trip["emergency_contact_name"],
        "emergency_phone": trip["emergency_contact_phone"],
        "alert_message": alert_msg,
        "whatsapp_url": f"https://wa.me/{clean_phone}?text={alert_msg}",
        "sms_url": f"sms:{clean_phone}?body={alert_msg}",
        "maps_link": f"https://maps.google.com/?q={trip['last_known_lat']},{trip['last_known_lng']}",
        "dispatched_at": trip["alert_dispatched_at"],
        "trip": trip
    }
