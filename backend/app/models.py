"""Pydantic v2 domain models and strict request/response schemas."""

from __future__ import annotations

from enum import Enum
from pydantic import BaseModel, Field


class ItemType(str, Enum):
    """Supported emergency relief supply categories."""

    WATER = "water"
    FOOD = "food"
    MEDICINE = "medicine"
    BLANKETS = "blankets"


class OrderStatus(str, Enum):
    """Lifecycle states for a relief dispatch order."""

    DISPATCHED = "dispatched"
    LOADED = "loaded"
    STALLED = "stalled"
    DELIVERED = "delivered"


class VehicleStatus(str, Enum):
    """Operational status of a fleet vehicle."""

    IDLE = "idle"
    EN_ROUTE = "en_route"


class Node(BaseModel):
    """A town or road junction in the regional logistics graph."""

    id: str = Field(..., pattern=r"^[a-z0-9_]{2,40}$")
    name: str
    lat: float
    lon: float
    kind: str = "town"


class RoadEdge(BaseModel):
    """An undirected road segment connecting two nodes."""

    id: str
    from_node: str
    to_node: str
    name: str
    distance_km: float
    blocked: bool = False


class Supplier(BaseModel):
    """A regional warehouse holding emergency relief inventory."""

    id: str
    name: str
    node_id: str
    stock: dict[ItemType, int]


class Camp(BaseModel):
    """A disaster relief camp housing displaced residents."""

    id: str
    name: str
    node_id: str
    population: int


class Vehicle(BaseModel):
    """A relief transport vehicle with fixed capacity."""

    id: str
    name: str
    node_id: str
    capacity: int
    status: VehicleStatus = VehicleStatus.IDLE
    current_order_id: str | None = None


class Hazard(BaseModel):
    """An active or cleared geographic hazard polygon."""

    id: str
    name: str
    kind: str = "flood"
    coordinates: list[tuple[float, float]]
    active: bool = True


class Order(BaseModel):
    """A relief delivery order assigned to a supplier, vehicle, and safe path."""

    id: str
    camp_id: str
    supplier_id: str
    vehicle_id: str
    item: ItemType
    quantity: int
    urgency: int
    status: OrderStatus
    path: list[str]
    path_index: int = 0
    distance_km: float
    eta_minutes: int
    reroutes: int = 0
    loaded_cargo: bool = False
    explanation: str = ""
    created_at: str


class AgentEvent(BaseModel):
    """Append-only audit event emitted by an autonomous agent."""

    id: int
    ts: str
    agent: str
    action: str
    reasoning: str


class WeatherSummary(BaseModel):
    """Cached regional weather observation from Open-Meteo."""

    source: str
    precipitation_mm: float
    heavy_rain: bool
    checked_at: str
    cached: bool = False


class RequestCreate(BaseModel):
    """Validated payload for submitting a relief supply request."""

    camp_id: str = Field(..., pattern=r"^[a-z0-9_]{2,40}$")
    item: ItemType
    quantity: int = Field(..., ge=1, le=5000)
    urgency: int = Field(default=3, ge=1, le=5)


class WorldStateResponse(BaseModel):
    """Serializable snapshot of the entire emergency logistics world."""

    version: int
    simulated: bool = True
    region: str
    nodes: list[Node]
    edges: list[RoadEdge]
    suppliers: list[Supplier]
    camps: list[Camp]
    vehicles: list[Vehicle]
    hazards: list[Hazard]
    orders: list[Order]
    events: list[AgentEvent]
    weather: WeatherSummary | None = None
