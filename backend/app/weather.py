"""Cached Open-Meteo rainfall scanner for the Kochi / Periyar corridor."""

from __future__ import annotations

import logging
import time
from datetime import datetime, timezone
from typing import Any

import httpx

from app.logging_utils import get_logger, log_structured
from app.models import WeatherSummary

_LOGGER = get_logger("reliefgrid.weather")

KOCHI_WEATHER_URL = (
    "https://api.open-meteo.com/v1/forecast"
    "?latitude=10.05&longitude=76.34&current=precipitation,rain"
)
HEAVY_RAIN_THRESHOLD_MM = 10.0


class WeatherClient:
    """Fetches current rainfall from Open-Meteo with an in-memory TTL cache."""

    def __init__(
        self,
        ttl_seconds: int = 300,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.ttl_seconds = ttl_seconds
        self._http_client = http_client
        self._cached_at_monotonic: float | None = None
        self._cached_summary: WeatherSummary | None = None

    def scan(self) -> WeatherSummary:
        """Return cached or freshly fetched rainfall observation."""
        now = time.monotonic()
        if (
            self._cached_summary is not None
            and self._cached_at_monotonic is not None
            and (now - self._cached_at_monotonic) < self.ttl_seconds
        ):
            return self._cached_summary.model_copy(update={"cached": True})

        try:
            data = self._fetch_json()
            current = data.get("current", {})
            precipitation = float(current.get("precipitation", current.get("rain", 0.0)) or 0.0)
            summary = WeatherSummary(
                source="open-meteo",
                precipitation_mm=round(precipitation, 2),
                heavy_rain=precipitation >= HEAVY_RAIN_THRESHOLD_MM,
                checked_at=datetime.now(timezone.utc).isoformat(),
                cached=False,
            )
            self._cached_summary = summary
            self._cached_at_monotonic = now
            return summary
        except Exception as exc:
            log_structured(
                _LOGGER,
                logging.WARNING,
                "Open-Meteo weather scan failed; returning safe fallback",
                error=type(exc).__name__,
            )
            if self._cached_summary is not None:
                return self._cached_summary.model_copy(update={"cached": True})
            return WeatherSummary(
                source="open-meteo-unavailable",
                precipitation_mm=0.0,
                heavy_rain=False,
                checked_at=datetime.now(timezone.utc).isoformat(),
                cached=False,
            )

    def _fetch_json(self) -> dict[str, Any]:
        if self._http_client is not None:
            resp = self._http_client.get(KOCHI_WEATHER_URL, timeout=5.0)
            resp.raise_for_status()
            return resp.json()
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(KOCHI_WEATHER_URL)
            resp.raise_for_status()
            return resp.json()
