"""FastAPI application — APSRTC Smart Yatra Assistant backend."""
import logging
import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.api.v1 import health, integrations, transit, stops, routes, journeys, assistant, expenses, reminders, preferences, guidance, safety

logging.basicConfig(level=logging.INFO)
logger = structlog.get_logger()
settings = get_settings()

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title="APSRTC Smart Yatra Assistant API",
    description=(
        "Accessibility-first public transport companion complementing the APSRTC ecosystem. "
        "⚠️ Not affiliated with or endorsed by APSRTC."
    ),
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(health.router, tags=["Health"])
app.include_router(integrations.router, prefix="/api/v1", tags=["Integrations"])
app.include_router(transit.router, prefix="/api/v1", tags=["Transit"])
app.include_router(stops.router, prefix="/api/v1", tags=["Stops"])
app.include_router(routes.router, prefix="/api/v1", tags=["Routes"])
app.include_router(journeys.router, prefix="/api/v1", tags=["Journeys"])
app.include_router(assistant.router, prefix="/api/v1", tags=["AI Assistant"])
app.include_router(expenses.router, prefix="/api/v1", tags=["Expenses"])
app.include_router(reminders.router, prefix="/api/v1", tags=["Reminders"])
app.include_router(preferences.router, prefix="/api/v1", tags=["Preferences"])
app.include_router(guidance.router, prefix="/api/v1", tags=["Guidance"])
app.include_router(safety.router, prefix="/api/v1", tags=["Emergency Safety"])


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("unhandled_exception", path=request.url.path, error=str(exc))
    return JSONResponse(status_code=500, content={"detail": "An unexpected error occurred."})


@app.on_event("startup")
async def startup_event():
    logger.info("APSRTC Smart Yatra Assistant backend starting", env=settings.app_env)
    logger.info("AI assistant", available=settings.ai_available, model=settings.gemini_model)
    logger.info("Transit provider", provider=settings.transit_provider)
