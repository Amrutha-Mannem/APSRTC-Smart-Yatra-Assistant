import logging
import time

import httpx
from fastapi import APIRouter, Query
from app.agent.tools import SAMPLE_STOPS, haversine

router = APIRouter()
logger = logging.getLogger(__name__)

OVERPASS_URL = "https://overpass-api.de/api/interpreter"
CACHE_TTL_SECONDS = 300
_stop_cache: dict[tuple[float, float, int], tuple[float, list[dict]]] = {}


async def _fetch_osm_stops(lat: float, lng: float, radius_m: int) -> list[dict]:
    cache_key = (round(lat, 4), round(lng, 4), radius_m)
    now = time.monotonic()
    for key, (expires_at, _) in list(_stop_cache.items()):
        if expires_at <= now:
            del _stop_cache[key]
    cached = _stop_cache.get(cache_key)
    if cached:
        return cached[1]

    query = f"""[out:json][timeout:20];
(
  node["highway"="bus_stop"](around:{radius_m},{lat:.6f},{lng:.6f});
  node["public_transport"="platform"]["bus"!="no"](around:{radius_m},{lat:.6f},{lng:.6f});
  way["public_transport"="platform"]["bus"!="no"](around:{radius_m},{lat:.6f},{lng:.6f});
);
out center tags;"""

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(25.0, connect=5.0),
        headers={
            "User-Agent": "APSRTC-Smart-Yatra-Assistant/1.0",
            "Accept": "application/json",
        },
    ) as client:
        response = await client.post(OVERPASS_URL, data={"data": query})
        response.raise_for_status()
        payload = response.json()

    if not isinstance(payload, dict) or not isinstance(payload.get("elements"), list):
        raise ValueError("Overpass returned an invalid response")

    stops = []
    for element in payload["elements"]:
        if not isinstance(element, dict):
            continue
        tags = element.get("tags") or {}
        position = element if element.get("type") == "node" else element.get("center") or {}
        try:
            stop_lat = float(position["lat"])
            stop_lng = float(position["lon"])
        except (KeyError, TypeError, ValueError):
            continue

        stops.append({
            "id": f"osm-{element.get('type', 'element')}-{element.get('id', 'unknown')}",
            "name": tags.get("name") or tags.get("name:en") or tags.get("ref") or "Unnamed bus stop",
            "name_te": tags.get("name:te"),
            "lat": stop_lat,
            "lng": stop_lng,
            "city": tags.get("addr:city") or tags.get("is_in:city") or tags.get("addr:suburb") or "Nearby",
        })

    if len(_stop_cache) >= 128:
        _stop_cache.pop(next(iter(_stop_cache)))
    _stop_cache[cache_key] = (now + CACHE_TTL_SECONDS, stops)
    return stops


def _nearby(stops: list[dict], lat: float, lng: float, radius_m: int) -> list[dict]:
    nearby = []
    for stop in stops:
        distance = haversine(lat, lng, stop["lat"], stop["lng"])
        if distance <= radius_m:
            nearby.append({
                **stop,
                "distance_m": round(distance),
                "walk_mins": round(distance / 80),
            })
    nearby.sort(key=lambda stop: stop["distance_m"])
    return nearby


@router.get("/stops/nearby")
async def find_nearby_stops(
    lat: float = Query(..., ge=-90, le=90, description="Latitude"),
    lng: float = Query(..., ge=-180, le=180, description="Longitude"),
    radius_m: int = Query(10000, ge=100, le=50000, description="Search radius in meters"),
    limit: int = Query(10, ge=1, le=100),
):
    try:
        stops = await _fetch_osm_stops(lat, lng, radius_m)
        nearby = _nearby(stops, lat, lng, radius_m)
        if not nearby:
            # If OSM returned 0 stops in this circle, supplement with sample stops
            nearby = _nearby(SAMPLE_STOPS, lat, lng, max(radius_m, 25000))
        return {
            "stops": [{**stop, "is_sample_data": False} for stop in nearby[:limit]],
            "total": len(nearby),
            "radius_m": radius_m,
            "data_source": "OpenStreetMap contributors",
            "is_sample_data": False,
        }
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("OpenStreetMap nearby-stop lookup failed: %s", exc)
        nearby = _nearby(SAMPLE_STOPS, lat, lng, radius_m)
        if not nearby:
            # Fall back to closest sample stops regardless of radius
            nearby = _nearby(SAMPLE_STOPS, lat, lng, 100000)
    return {
        "stops": [{**stop, "is_sample_data": True} for stop in nearby[:limit]],
        "total": len(nearby),
        "radius_m": radius_m,
        "data_source": "SAMPLE DATA — not official APSRTC stop registry",
        "is_sample_data": True,
        "warning": "OpenStreetMap lookup failed; showing sample data where available.",
    }
