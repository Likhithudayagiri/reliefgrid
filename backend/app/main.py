"""FastAPI application serving REST API, SSE stream, background ticks, and static UI."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from enum import Enum
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from app.agents import Orchestrator
from app.agents.orchestrator import UnknownCampError
from app.config import Settings, load_settings
from app.llm import GeminiNarrator
from app.logging_utils import get_logger, log_structured
from app.models import RequestCreate, WorldStateResponse
from app.security import (
    SecurityHeadersMiddleware,
    SlidingWindowRateLimiter,
    verify_reset_token,
)
from app.seed import DEMO_FLOOD_HAZARD, SCENARIO_HAZARDS
from app.weather import WeatherClient
from app.world import World

_LOGGER = get_logger("reliefgrid.api")


class ScenarioHazardKind(str, Enum):
    """Supported preset scenario hazard identifiers."""

    FLOOD = "flood"
    LANDSLIDE = "landslide"
    EARTHQUAKE = "earthquake"


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


def create_app(
    settings: Settings | None = None,
    narrator: GeminiNarrator | None = None,
    weather_client: WeatherClient | None = None,
    static_dir: Path | None = None,
) -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    cfg = settings or load_settings()
    world = World()
    llm_narrator = narrator or GeminiNarrator(
        api_key=cfg.gemini_api_key,
        model=cfg.gemini_model,
        timeout_seconds=cfg.llm_timeout_seconds,
    )
    weather = weather_client or WeatherClient(ttl_seconds=cfg.weather_cache_ttl_seconds)
    orchestrator = Orchestrator(world, narrator=llm_narrator, weather_client=weather)
    rate_limiter = SlidingWindowRateLimiter(
        max_requests=cfg.rate_limit_max_requests,
        window_seconds=cfg.rate_limit_window_seconds,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        stop_event = asyncio.Event()
        tick_task: asyncio.Task[None] | None = None

        async def _sim_loop() -> None:
            while not stop_event.is_set():
                try:
                    await asyncio.wait_for(stop_event.wait(), timeout=cfg.tick_seconds)
                except asyncio.TimeoutError:
                    orchestrator.tick()

        if cfg.tick_seconds > 0:
            tick_task = asyncio.create_task(_sim_loop())
            log_structured(
                _LOGGER,
                logging.INFO,
                "Simulation background tick loop started",
                tick_seconds=cfg.tick_seconds,
            )

        try:
            yield
        finally:
            stop_event.set()
            if tick_task is not None:
                await tick_task
            llm_narrator.close()

    app = FastAPI(
        title="ReliefGrid Emergency Logistics Swarm",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.state.settings = cfg
    app.state.world = world
    app.state.orchestrator = orchestrator

    app.add_middleware(SecurityHeadersMiddleware)
    if cfg.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=list(cfg.allowed_origins),
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type", "X-Reset-Token"],
        )

    @app.exception_handler(Exception)
    async def _safe_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        log_structured(
            _LOGGER,
            logging.ERROR,
            "Unhandled server exception",
            error=type(exc).__name__,
        )
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    def _enforce_rate_limit(request: Request) -> None:
        if not rate_limiter.allow(_client_ip(request)):
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded. Please wait before retrying.",
            )

    @app.get("/health")
    def health() -> dict[str, object]:
        return {"status": "ok", "version": world.version}

    @app.get("/api/state", response_model=WorldStateResponse)
    def get_state() -> WorldStateResponse:
        return world.snapshot()

    @app.get("/api/events")
    def get_events(after: int = Query(default=0, ge=0)) -> dict[str, object]:
        events = world.get_events_after(after)
        return {"events": [e.model_dump() for e in events]}

    @app.get("/api/stream")
    async def stream_events(
        request: Request,
        after: int = Query(default=0, ge=0),
        once: bool = Query(default=False),
    ) -> StreamingResponse:
        async def _event_generator() -> AsyncIterator[str]:
            last_event_id = after
            last_version = -1

            initial_state = world.snapshot()
            last_version = initial_state.version
            yield f"event: state\ndata: {initial_state.model_dump_json()}\n\n"
            for ev in initial_state.events:
                if ev.id > last_event_id:
                    yield f"event: agent_event\ndata: {ev.model_dump_json()}\n\n"
                    last_event_id = ev.id

            if once:
                return

            while True:
                if await request.is_disconnected():
                    break

                new_events = world.get_events_after(last_event_id)
                for ev in new_events:
                    yield f"event: agent_event\ndata: {ev.model_dump_json()}\n\n"
                    last_event_id = ev.id

                current_version = world.version
                if current_version != last_version:
                    snap = world.snapshot()
                    last_version = snap.version
                    yield f"event: state\ndata: {snap.model_dump_json()}\n\n"
                else:
                    yield ": keepalive\n\n"

                await asyncio.sleep(0.5)

        return StreamingResponse(
            _event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @app.post("/api/requests")
    def create_request(payload: RequestCreate, request: Request) -> dict[str, object]:
        _enforce_rate_limit(request)
        try:
            orders = orchestrator.handle_request(payload)
        except UnknownCampError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return {
            "orders": [o.model_dump() for o in orders],
            "state_version": world.version,
        }

    @app.post("/api/scenario/flood")
    def trigger_flood(request: Request) -> dict[str, object]:
        _enforce_rate_limit(request)
        blocked = orchestrator.trigger_hazard(DEMO_FLOOD_HAZARD)
        return {
            "hazard_id": DEMO_FLOOD_HAZARD.id,
            "blocked_edges": sorted(blocked),
            "state_version": world.version,
        }

    @app.post("/api/scenario/hazard/{hazard_kind}")
    def trigger_preset_hazard(
        hazard_kind: ScenarioHazardKind, request: Request
    ) -> dict[str, object]:
        _enforce_rate_limit(request)
        hazard = SCENARIO_HAZARDS[hazard_kind.value]
        blocked = orchestrator.trigger_hazard(hazard)
        return {
            "hazard_id": hazard.id,
            "blocked_edges": sorted(blocked),
            "state_version": world.version,
        }

    @app.post("/api/scenario/clear")
    def clear_flood(request: Request) -> dict[str, object]:
        _enforce_rate_limit(request)
        updated = orchestrator.clear_hazards()
        return {
            "resumed_or_rerouted": [o.id for o in updated],
            "state_version": world.version,
        }

    @app.post("/api/weather/scan")
    def scan_weather(request: Request) -> dict[str, object]:
        _enforce_rate_limit(request)
        summary = orchestrator.scan_weather()
        return {"weather": summary.model_dump(), "state_version": world.version}

    @app.post("/api/tick")
    def step_tick(request: Request) -> dict[str, object]:
        _enforce_rate_limit(request)
        progressed = orchestrator.tick()
        return {
            "progressed_orders": [o.id for o in progressed],
            "state_version": world.version,
        }

    @app.post("/api/reset")
    def reset_world(
        request: Request,
        x_reset_token: str | None = Header(default=None, alias="X-Reset-Token"),
    ) -> dict[str, object]:
        _enforce_rate_limit(request)
        if not cfg.reset_token:
            raise HTTPException(
                status_code=403,
                detail="Reset endpoint is disabled when RESET_TOKEN is unset.",
            )
        if not verify_reset_token(x_reset_token, cfg.reset_token):
            raise HTTPException(status_code=403, detail="Invalid reset token.")
        world.reset()
        return {"status": "reset", "state_version": world.version}

    dist_dir = static_dir or (Path(__file__).resolve().parents[2] / "frontend" / "dist")
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        index_file = dist_dir / "index.html"

        @app.get("/", include_in_schema=False)
        def serve_spa() -> FileResponse:
            return FileResponse(str(index_file))

    return app


app = create_app()
