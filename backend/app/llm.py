"""Gemini narration helper with strict JSON grounding, 6s timeout, and fallback."""

from __future__ import annotations

import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any

from app.logging_utils import get_logger, log_structured

_LOGGER = get_logger("reliefgrid.llm")


def _clamp_two_sentences(text: str) -> str:
    """Trim LLM output to at most two clean sentences."""
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return ""
    parts = re.split(r"(?<=[.!?])\s+", cleaned)
    return " ".join(parts[:2])


class GeminiNarrator:
    """Explains dispatch and re-route decisions via Google AI Studio Gemini SDK."""

    def __init__(
        self,
        api_key: str = "",
        model: str = "gemini-2.5-flash",
        timeout_seconds: float = 6.0,
        client: Any | None = None,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip() or "gemini-2.5-flash"
        self.timeout_seconds = timeout_seconds
        self._client = client
        self._executor = ThreadPoolExecutor(max_workers=2)

    def _get_client(self) -> Any | None:
        if self._client is not None:
            return self._client
        if not self.api_key:
            return None
        from google import genai

        self._client = genai.Client(api_key=self.api_key)
        return self._client

    def _call_gemini(self, task_kind: str, facts: dict[str, Any]) -> str | None:
        client = self._get_client()
        if client is None:
            return None

        payload_json = json.dumps(facts, separators=(",", ":"), sort_keys=True)
        prompt = (
            "You are an emergency logistics narrator. "
            "Write at most two concise sentences explaining the decision below. "
            "Use ONLY the structured JSON facts provided; do not invent numbers or places.\n"
            f"Decision type: {task_kind}\n"
            f"Facts JSON: {payload_json}"
        )

        def _invoke() -> str:
            resp = client.models.generate_content(
                model=self.model,
                contents=prompt,
            )
            return getattr(resp, "text", "") or ""

        future = self._executor.submit(_invoke)
        try:
            raw = future.result(timeout=self.timeout_seconds)
            clamped = _clamp_two_sentences(raw)
            return clamped or None
        except (FuturesTimeoutError, Exception) as exc:
            log_structured(
                _LOGGER,
                logging.WARNING,
                "Gemini narration failed; using deterministic fallback",
                task_kind=task_kind,
                error=type(exc).__name__,
            )
            return None

    def explain_dispatch(self, facts: dict[str, Any]) -> str:
        """Explain a dispatch decision in <=2 sentences using Gemini or fallback."""
        llm_text = self._call_gemini("dispatch", facts)
        if llm_text:
            return llm_text
        return (
            f"Dispatched {facts['vehicle']} from {facts['supplier']} to {facts['camp']} "
            f"with {facts['quantity']} {facts['item']} along a {facts['distance_km']} km "
            f"hazard-free route (urgency {facts['urgency']}/5, ETA {facts['eta_minutes']} min)."
        )

    def explain_reroute(self, facts: dict[str, Any]) -> str:
        """Explain a hazard-triggered re-route in <=2 sentences using Gemini or fallback."""
        llm_text = self._call_gemini("reroute", facts)
        if llm_text:
            return llm_text
        return (
            f"Re-routed {facts['vehicle']} around blocked roads to {facts['camp']} "
            f"from {facts['old_distance_km']} km to {facts['new_distance_km']} km "
            f"via {facts['hop_count']} safe hops (ETA {facts['eta_minutes']} min)."
        )

    def close(self) -> None:
        """Release background thread pool resources cleanly on shutdown."""
        self._executor.shutdown(wait=False)
