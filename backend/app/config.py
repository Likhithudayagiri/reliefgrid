"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Immutable runtime settings derived from environment variables."""

    gemini_api_key: str
    gemini_model: str
    port: int
    tick_seconds: float
    reset_token: str
    allowed_origins: tuple[str, ...]
    rate_limit_max_requests: int
    rate_limit_window_seconds: int
    weather_cache_ttl_seconds: int
    llm_timeout_seconds: float


def load_settings() -> Settings:
    """Load settings from the current process environment."""
    raw_origins = os.getenv("ALLOWED_ORIGINS", "").strip()
    origins = tuple(o.strip() for o in raw_origins.split(",") if o.strip())
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash",
        port=int(os.getenv("PORT", "8080")),
        tick_seconds=float(os.getenv("TICK_SECONDS", "3")),
        reset_token=os.getenv("RESET_TOKEN", "").strip(),
        allowed_origins=origins,
        rate_limit_max_requests=int(os.getenv("RATE_LIMIT_MAX", "30")),
        rate_limit_window_seconds=int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60")),
        weather_cache_ttl_seconds=int(os.getenv("WEATHER_CACHE_TTL_SECONDS", "300")),
        llm_timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "6.0")),
    )
