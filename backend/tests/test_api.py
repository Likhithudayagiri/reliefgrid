"""Phase 3 tests: FastAPI endpoints, validation, security headers, reset token, and SSE."""

from __future__ import annotations

import json
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config import Settings
from app.llm import GeminiNarrator
from app.main import create_app
from app.weather import WeatherClient


def _make_settings(**overrides) -> Settings:
    defaults = dict(
        gemini_api_key="",
        gemini_model="gemini-2.5-flash",
        port=8080,
        tick_seconds=0.0,
        reset_token="secret-reset-123",
        allowed_origins=(),
        rate_limit_max_requests=50,
        rate_limit_window_seconds=60,
        weather_cache_ttl_seconds=300,
        llm_timeout_seconds=6.0,
    )
    defaults.update(overrides)
    return Settings(**defaults)


def test_health_and_security_headers() -> None:
    app = create_app(settings=_make_settings())
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"
        assert res.headers["X-Content-Type-Options"] == "nosniff"
        assert res.headers["X-Frame-Options"] == "DENY"
        assert res.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
        assert "tile.openstreetmap.org" in res.headers["Content-Security-Policy"]
        assert "Access-Control-Allow-Origin" not in res.headers


def test_unknown_camp_returns_404_and_invalid_inputs_return_422() -> None:
    app = create_app(settings=_make_settings())
    with TestClient(app) as client:
        # Unknown camp -> 404
        res_404 = client.post(
            "/api/requests",
            json={"camp_id": "camp_missing", "item": "water", "quantity": 50, "urgency": 3},
        )
        assert res_404.status_code == 404

        # Bad item -> 422
        assert (
            client.post(
                "/api/requests",
                json={"camp_id": "camp_aluva", "item": "fuel", "quantity": 50, "urgency": 3},
            ).status_code
            == 422
        )
        # Negative quantity -> 422
        assert (
            client.post(
                "/api/requests",
                json={"camp_id": "camp_aluva", "item": "water", "quantity": -5, "urgency": 3},
            ).status_code
            == 422
        )
        # Huge quantity (> 5000) -> 422
        assert (
            client.post(
                "/api/requests",
                json={"camp_id": "camp_aluva", "item": "water", "quantity": 5001, "urgency": 3},
            ).status_code
            == 422
        )
        # Bad camp_id pattern (free-text / injection attempt) -> 422
        assert (
            client.post(
                "/api/requests",
                json={
                    "camp_id": "camp_aluva; DROP TABLE",
                    "item": "water",
                    "quantity": 10,
                    "urgency": 3,
                },
            ).status_code
            == 422
        )


def test_end_to_end_flood_reroute_via_api() -> None:
    mock_http = SimpleNamespace(
        get=lambda url, timeout=5.0: SimpleNamespace(
            raise_for_status=lambda: None,
            json=lambda: {"current": {"precipitation": 16.5}},
        )
    )
    app = create_app(
        settings=_make_settings(),
        narrator=GeminiNarrator(api_key=""),
        weather_client=WeatherClient(ttl_seconds=300, http_client=mock_http),
    )
    with TestClient(app) as client:
        # 1. Request 200 medicine for Aluva camp
        req = client.post(
            "/api/requests",
            json={"camp_id": "camp_aluva", "item": "medicine", "quantity": 200, "urgency": 4},
        )
        assert req.status_code == 200
        orders = req.json()["orders"]
        assert len(orders) == 1
        assert orders[0]["path"] == ["kochi", "ernakulam", "edappally", "aluva"]

        # 2. Scan weather
        w = client.post("/api/weather/scan")
        assert w.status_code == 200
        assert w.json()["weather"]["heavy_rain"] is True

        # 3. Trigger flood -> forces reroute around NH544 Periyar Bridge
        flood = client.post("/api/scenario/flood")
        assert flood.status_code == 200
        assert "road_edappally_aluva" in flood.json()["blocked_edges"]

        state = client.get("/api/state").json()
        assert state["orders"][0]["reroutes"] == 1

        # 4. Tick until delivered
        for _ in range(8):
            client.post("/api/tick")
        final_state = client.get("/api/state").json()
        assert final_state["orders"][0]["status"] == "delivered"

        # 5. Clear flood
        cleared = client.post("/api/scenario/clear")
        assert cleared.status_code == 200
        events = client.get("/api/events?after=0").json()["events"]
        assert any(e["action"] == "ORDER_REROUTED" for e in events)


def test_reset_requires_valid_token_and_disabled_when_unset() -> None:
    # Missing RESET_TOKEN -> 403 even with header
    app_disabled = create_app(settings=_make_settings(reset_token=""))
    with TestClient(app_disabled) as client:
        assert (
            client.post("/api/reset", headers={"X-Reset-Token": "anything"}).status_code == 403
        )

    # Configured RESET_TOKEN -> wrong token 403, right token 200
    app_enabled = create_app(settings=_make_settings(reset_token="top-secret"))
    with TestClient(app_enabled) as client:
        assert client.post("/api/reset").status_code == 403
        assert (
            client.post("/api/reset", headers={"X-Reset-Token": "wrong"}).status_code == 403
        )
        ok = client.post("/api/reset", headers={"X-Reset-Token": "top-secret"})
        assert ok.status_code == 200
        assert ok.json()["status"] == "reset"


def test_rate_limit_blocks_excess_post_requests() -> None:
    app = create_app(settings=_make_settings(rate_limit_max_requests=2, rate_limit_window_seconds=60))
    with TestClient(app) as client:
        assert client.post("/api/tick").status_code == 200
        assert client.post("/api/tick").status_code == 200
        assert client.post("/api/tick").status_code == 429


def test_sse_stream_emits_initial_state_and_agent_events() -> None:
    app = create_app(settings=_make_settings())
    with TestClient(app) as client:
        with client.stream("GET", "/api/stream?after=0&once=true") as response:
            assert response.status_code == 200
            lines = list(response.iter_lines())
            joined = "\n".join(lines)
            assert "event: state" in joined
            assert "event: agent_event" in joined
            data_line = next(l for l in lines if l.startswith("data: "))
            parsed = json.loads(data_line.removeprefix("data: "))
            assert parsed["simulated"] is True


def test_preset_hazard_landslide_blocks_mc_road_and_rejects_invalid_kind() -> None:
    app = create_app(settings=_make_settings())
    with TestClient(app) as client:
        res = client.post("/api/scenario/hazard/landslide")
        assert res.status_code == 200
        assert "road_perumbavoor_muvattupuzha" in res.json()["blocked_edges"]

        bad = client.post("/api/scenario/hazard/meteor")
        assert bad.status_code == 422
