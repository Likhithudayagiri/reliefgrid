"""Hazard Agent: manages disaster polygons, road blockages, and weather scans."""

from __future__ import annotations

from app.agents.base import BaseAgent
from app.models import Hazard, WeatherSummary
from app.routing import compute_blocked_edges
from app.weather import WeatherClient


class HazardAgent(BaseAgent):
    """Tracks geographic hazards, computes blocked roads, and scans rainfall."""

    name = "HazardAgent"

    def add_hazard(self, hazard: Hazard) -> set[str]:
        """Activate a hazard polygon, update blocked roads, and log impact."""
        with self.world.lock:
            self.world.hazards[hazard.id] = hazard.model_copy(deep=True)
            blocked_ids = compute_blocked_edges(
                self.world.nodes, self.world.edges, self.world.hazards.values()
            )
            self.world.bump_version()
            blocked_names = [
                e.name for e in self.world.edges if e.id in blocked_ids
            ]
            road_list = ", ".join(blocked_names) if blocked_names else "no roads"
            self.log(
                action="HAZARD_DETECTED",
                reasoning=f"{hazard.name} active; blocked corridors: {road_list}.",
            )
            return blocked_ids

    def clear_hazards(self) -> int:
        """Deactivate all active hazards, reopen roads, and log clearance."""
        with self.world.lock:
            cleared = 0
            for hazard in self.world.hazards.values():
                if hazard.active:
                    hazard.active = False
                    cleared += 1
            compute_blocked_edges(
                self.world.nodes, self.world.edges, self.world.hazards.values()
            )
            self.world.bump_version()
            self.log(
                action="HAZARDS_CLEARED",
                reasoning=(
                    f"Cleared {cleared} active hazard(s); all corridor roads reopened."
                ),
            )
            return cleared

    def scan_weather(self, weather_client: WeatherClient) -> WeatherSummary:
        """Fetch cached/live Open-Meteo rainfall and flag heavy precipitation."""
        summary = weather_client.scan()
        with self.world.lock:
            self.world.weather = summary
            self.world.bump_version()
            action = "HEAVY_RAIN_ALERT" if summary.heavy_rain else "WEATHER_SCAN"
            cache_note = "cached" if summary.cached else "live"
            self.log(
                action=action,
                reasoning=(
                    f"Open-Meteo ({cache_note}) precipitation: {summary.precipitation_mm} mm; "
                    f"heavy_rain={summary.heavy_rain}."
                ),
            )
            return summary
