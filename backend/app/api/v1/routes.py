from fastapi import APIRouter, Query
from app.agent.tools import SAMPLE_ROUTES, SAMPLE_STOPS

router = APIRouter()


def _enrich_route(route: dict) -> dict:
    origin_stop = next((s for s in SAMPLE_STOPS if s["id"] == route["origin"]), {})
    dest_stop = next((s for s in SAMPLE_STOPS if s["id"] == route["destination"]), {})
    return {
        **route,
        "origin_stop": origin_stop,
        "destination_stop": dest_stop,
        "is_sample_data": True,
        "data_source": "SAMPLE DATA — not official APSRTC timetable",
    }


@router.get("/routes/search")
async def search_routes(
    origin: str = Query(...), 
    destination: str = Query(...),
):
    matched = []
    ol = origin.lower()
    dl = destination.lower()
    for route in SAMPLE_ROUTES:
        os = next((s for s in SAMPLE_STOPS if s["id"] == route["origin"]), {})
        ds = next((s for s in SAMPLE_STOPS if s["id"] == route["destination"]), {})
        if (ol in os.get("name","").lower() or ol in os.get("city","").lower()) and \
           (dl in ds.get("name","").lower() or dl in ds.get("city","").lower()):
            matched.append(_enrich_route(route))
    return {"routes": matched, "total": len(matched), "is_sample_data": True}


@router.get("/routes")
async def list_routes():
    return {
        "routes": [_enrich_route(r) for r in SAMPLE_ROUTES],
        "total": len(SAMPLE_ROUTES),
        "is_sample_data": True,
    }
