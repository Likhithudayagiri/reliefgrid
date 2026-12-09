"""Thread-safe in-memory World state container.

Production Persistence Note:
    This module holds ephemeral in-memory state guarded by a re-entrant lock
    so Cloud Run with --min-instances=1 --max-instances=1 keeps REST and SSE
    consistent. To swap in Google Cloud Firestore, replace the lock-protected
    dictionaries in `World` with transactional reads/writes to a
    `worlds/default` document (and an `events` subcollection) using
    `google-cloud-firestore`, incrementing `version` on each transaction.
"""

from __future__ import annotations

import threading
from datetime import datetime, timezone

from app.models import (
    AgentEvent,
    Camp,
    Hazard,
    Node,
    Order,
    RoadEdge,
    Supplier,
    Vehicle,
    WeatherSummary,
    WorldStateResponse,
)
from app.routing import compute_blocked_edges
from app.seed import (
    DEMO_REGION_NAME,
    build_seed_camps,
    build_seed_edges,
    build_seed_nodes,
    build_seed_suppliers,
    build_seed_vehicles,
)


class World:
    """Shared mutable logistics world accessed by all agents and API routes."""

    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.nodes: dict[str, Node] = {}
        self.edges: list[RoadEdge] = []
        self.suppliers: dict[str, Supplier] = {}
        self.camps: dict[str, Camp] = {}
        self.vehicles: dict[str, Vehicle] = {}
        self.hazards: dict[str, Hazard] = {}
        self.orders: dict[str, Order] = {}
        self.events: list[AgentEvent] = []
        self.weather: WeatherSummary | None = None
        self.version: int = 0
        self._next_event_id: int = 1
        self._next_order_num: int = 1
        self.reset()

    def reset(self) -> None:
        """Reset all entities, hazards, orders, and events to the initial seed state."""
        with self.lock:
            self.nodes = build_seed_nodes()
            self.edges = build_seed_edges(self.nodes)
            self.suppliers = build_seed_suppliers()
            self.camps = build_seed_camps()
            self.vehicles = build_seed_vehicles()
            self.hazards = {}
            self.orders = {}
            self.events = []
            self.weather = None
            self._next_event_id = 1
            self._next_order_num = 1
            compute_blocked_edges(self.nodes, self.edges, self.hazards.values())
            self.version += 1
            self.record_event(
                agent="Orchestrator",
                action="WORLD_INITIALIZED",
                reasoning=(
                    "Seeded Kochi / Periyar corridor with 9 towns, 14 roads, "
                    "4 suppliers, 4 relief camps, and 4 fleet vehicles."
                ),
            )

    def bump_version(self) -> int:
        """Increment and return the state snapshot version counter."""
        with self.lock:
            self.version += 1
            return self.version

    def next_order_id(self) -> str:
        """Allocate a sequential deterministic order identifier."""
        with self.lock:
            oid = f"ord_{self._next_order_num:03d}"
            self._next_order_num += 1
            return oid

    def record_event(self, agent: str, action: str, reasoning: str) -> AgentEvent:
        """Append a new AgentEvent to the audit log and bump state version."""
        with self.lock:
            event = AgentEvent(
                id=self._next_event_id,
                ts=datetime.now(timezone.utc).isoformat(),
                agent=agent,
                action=action,
                reasoning=reasoning,
            )
            self._next_event_id += 1
            self.events.append(event)
            self.version += 1
            return event

    def get_events_after(self, after_id: int) -> list[AgentEvent]:
        """Return all events with id strictly greater than `after_id`."""
        with self.lock:
            return [e.model_copy() for e in self.events if e.id > after_id]

    def snapshot(self) -> WorldStateResponse:
        """Return an immutable copy of the current world state."""
        with self.lock:
            return WorldStateResponse(
                version=self.version,
                simulated=True,
                region=DEMO_REGION_NAME,
                nodes=[n.model_copy() for n in self.nodes.values()],
                edges=[e.model_copy() for e in self.edges],
                suppliers=[s.model_copy(deep=True) for s in self.suppliers.values()],
                camps=[c.model_copy() for c in self.camps.values()],
                vehicles=[v.model_copy() for v in self.vehicles.values()],
                hazards=[h.model_copy(deep=True) for h in self.hazards.values()],
                orders=[o.model_copy(deep=True) for o in self.orders.values()],
                events=[e.model_copy() for e in self.events],
                weather=self.weather.model_copy() if self.weather else None,
            )
