from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
ENV_FILES = (PROJECT_ROOT / ".env", BACKEND_DIR / ".env")


class Settings(BaseSettings):
    # Database
    database_url: str = "postgresql+asyncpg://bussaathi:bussaathi@localhost:5432/bussaathi"
    database_url_sync: str = "postgresql+psycopg2://bussaathi:bussaathi@localhost:5432/bussaathi"

    # AI
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-3.8-flash"
    embedding_model: str = "models/text-embedding-004"

    # APSRTC
    apsrtc_api_base_url: Optional[str] = None
    apsrtc_api_key: Optional[str] = None
    apsrtc_live_track_url: str = "https://apsrtclivetrack.com/#/"
    apsrtc_reservation_url: str = "http://www.apsrtconline.in"

    # Transit provider: "demo" or "apsrtc"
    transit_provider: str = "demo"

    # App
    app_env: str = "development"
    app_secret_key: str = "change-me-in-production"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    # Redis
    redis_url: Optional[str] = None

    # Map
    map_tile_url: str = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    map_attribution: str = "© OpenStreetMap contributors"

    model_config = SettingsConfigDict(
        env_file=ENV_FILES,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("gemini_api_key", "apsrtc_api_key", "apsrtc_api_base_url", mode="before")
    @classmethod
    def _empty_to_none(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip().strip('"').strip("'")
            return cleaned or None
        return value

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    @property
    def ai_available(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache()
def get_settings() -> Settings:
    return Settings()
