import httpx
import pytest

from app.api.v1 import stops


@pytest.mark.asyncio
async def test_nearby_stops_returns_sorted_openstreetmap_results(monkeypatch):
    async def fake_fetch(lat, lng, radius_m):
        return [
            {"id": "osm-node-2", "name": "Far stop", "lat": 16.51, "lng": 80.65, "city": "Nearby"},
            {"id": "osm-node-1", "name": "Close stop", "lat": 16.5063, "lng": 80.6481, "city": "Nearby"},
        ]

    monkeypatch.setattr(stops, "_fetch_osm_stops", fake_fetch)

    result = await stops.find_nearby_stops(16.5062, 80.6480, 5000, 5)

    assert result["data_source"] == "OpenStreetMap contributors"
    assert result["is_sample_data"] is False
    assert [stop["name"] for stop in result["stops"]] == ["Close stop", "Far stop"]


@pytest.mark.asyncio
async def test_nearby_stops_falls_back_to_labeled_sample_data(monkeypatch):
    async def failed_fetch(lat, lng, radius_m):
        raise httpx.ConnectError("offline")

    monkeypatch.setattr(stops, "_fetch_osm_stops", failed_fetch)

    result = await stops.find_nearby_stops(16.5062, 80.6480, 5000, 5)

    assert result["is_sample_data"] is True
    assert "SAMPLE DATA" in result["data_source"]
    assert result["warning"]
    assert result["stops"][0]["name"] == "Vijayawada Bus Stand (Pandit Nehru)"