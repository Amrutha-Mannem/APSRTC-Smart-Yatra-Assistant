"""Transit Provider Interface and Implementations."""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional
from datetime import datetime, timezone
import math


@dataclass
class TrackingDestination:
    url: str
    label: str
    tracking_state: str  # OFFICIAL_HANDOFF | OFFICIAL_LIVE | SIMULATED_DEMO


@dataclass 
class VehicleStatus:
    vehicle_id: str
    service_id: str
    latitude: float
    longitude: float
    speed_kmh: Optional[float]
    heading_deg: Optional[float]
    recorded_at: datetime
    tracking_state: str  # OFFICIAL_LIVE | SIMULATED_DEMO
    is_stale: bool = False


class TransitProvider(ABC):
    @abstractmethod
    async def get_tracking_destination(self, service_id: Optional[str] = None) -> TrackingDestination:
        pass

    @abstractmethod
    async def get_vehicle_status(self, service_id: str) -> Optional[VehicleStatus]:
        pass

    @abstractmethod
    def get_capability_summary(self) -> dict:
        pass


class APSRTCProvider(TransitProvider):
    """
    Official APSRTC provider.
    Current status: OFFICIAL_HANDOFF only — no public API available.
    Stub ready for authorized API credentials.
    """
    LIVE_TRACK_URL = "https://apsrtclivetrack.com/#/"
    RESERVATION_URL = "http://www.apsrtconline.in"

    async def get_tracking_destination(self, service_id: Optional[str] = None) -> TrackingDestination:
        return TrackingDestination(
            url=self.LIVE_TRACK_URL,
            label="APSRTC Official Live Track",
            tracking_state="OFFICIAL_HANDOFF",
        )

    async def get_vehicle_status(self, service_id: str) -> Optional[VehicleStatus]:
        # No public API available — return None (not simulated)
        return None

    def get_capability_summary(self) -> dict:
        return {
            "provider": "APSRTCProvider",
            "tracking_state": "OFFICIAL_HANDOFF",
            "live_vehicle_data": False,
            "route_data": False,
            "tracking_url": self.LIVE_TRACK_URL,
            "note": "No public APSRTC API available. Integration ready for authorized credentials.",
        }


class DemoTransitProvider(TransitProvider):
    """
    Demo provider with simulated bus movement on sample routes.
    NEVER presents data as official APSRTC.
    Uses deterministic time-based playback for reproducible demos.
    """
    # Sample route: Vijayawada → Visakhapatnam
    DEMO_WAYPOINTS = [
        (16.5062, 80.6480),  # Vijayawada
        (16.6500, 81.0200),  # Eluru area
        (16.9500, 81.7800),  # Rajahmundry area
        (17.3000, 82.1900),  # Kakinada area
        (17.6868, 83.2185),  # Visakhapatnam
    ]

    def _get_demo_position(self, service_id: str = "R001"):
        """Deterministic position based on current minute."""
        now = datetime.now(timezone.utc)
        # Cycle every 10 minutes through the route
        cycle_progress = (now.minute % 10) / 10.0
        total_pts = len(self.DEMO_WAYPOINTS) - 1
        segment_idx = int(cycle_progress * total_pts)
        segment_idx = min(segment_idx, total_pts - 1)
        segment_progress = (cycle_progress * total_pts) - segment_idx

        p1 = self.DEMO_WAYPOINTS[segment_idx]
        p2 = self.DEMO_WAYPOINTS[segment_idx + 1]
        lat = p1[0] + (p2[0] - p1[0]) * segment_progress
        lng = p1[1] + (p2[1] - p1[1]) * segment_progress

        # Approximate heading
        dlat = p2[0] - p1[0]
        dlng = p2[1] - p1[1]
        heading = math.degrees(math.atan2(dlng, dlat)) % 360

        return lat, lng, heading

    async def get_tracking_destination(self, service_id: Optional[str] = None) -> TrackingDestination:
        return TrackingDestination(
            url="/demo",
            label="🎭 Simulated Demo Map",
            tracking_state="SIMULATED_DEMO",
        )

    async def get_vehicle_status(self, service_id: str) -> Optional[VehicleStatus]:
        lat, lng, heading = self._get_demo_position(service_id)
        return VehicleStatus(
            vehicle_id=f"DEMO-{service_id}",
            service_id=service_id,
            latitude=round(lat, 4),
            longitude=round(lng, 4),
            speed_kmh=65.0,
            heading_deg=round(heading, 1),
            recorded_at=datetime.now(timezone.utc),
            tracking_state="SIMULATED_DEMO",
        )

    def get_capability_summary(self) -> dict:
        return {
            "provider": "DemoTransitProvider",
            "tracking_state": "SIMULATED_DEMO",
            "live_vehicle_data": False,
            "simulated_vehicle_data": True,
            "route_data": True,
            "note": "🎭 DEMO MODE — All vehicle data is simulated. Never presented as official APSRTC data.",
        }


def get_transit_provider(provider_name: str = "demo") -> TransitProvider:
    if provider_name == "apsrtc":
        return APSRTCProvider()
    return DemoTransitProvider()
