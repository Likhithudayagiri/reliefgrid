"""Phase 2 tests: multi-agent orchestration, splitting, re-routing, stalls, and LLM fallback."""

from __future__ import annotations

from types import SimpleNamespace

from app.agents import Orchestrator
from app.agents.orchestrator import UnknownCampError
from app.llm import GeminiNarrator
from app.models import Hazard, ItemType, OrderStatus, RequestCreate, VehicleStatus
from app.seed import DEMO_FLOOD_HAZARD
from app.weather import WeatherClient
from app.world import World


class _FakeGeminiModels:
    def __init__(self, text: str = "Mocked Gemini explanation. Route verified.") -> None:
        self.calls: list[dict] = []
        self._text = text

    def generate_content(self, model: str, contents: str):
        self.calls.append({"model": model, "contents": contents})
        return SimpleNamespace(text=self._text)


class _FailingGeminiModels:
    def generate_content(self, model: str, contents: str):
        raise RuntimeError("Simulated Gemini outage")


def test_request_creates_order_and_reserves_stock() -> None:
    world = World()
    orch = Orchestrator(world, narrator=GeminiNarrator(api_key=""))
    initial_med = world.suppliers["sup_ernakulam"].stock[ItemType.MEDICINE]

    orders = orch.handle_request(
        RequestCreate(camp_id="camp_aluva", item=ItemType.MEDICINE, quantity=200, urgency=4)
    )

    assert len(orders) == 1
    order = orders[0]
    assert order.status == OrderStatus.DISPATCHED
    assert order.supplier_id == "sup_ernakulam"
    assert order.path == ["kochi", "ernakulam", "edappally", "aluva"]
    assert world.suppliers["sup_ernakulam"].stock[ItemType.MEDICINE] == initial_med - 200
    assert world.vehicles[order.vehicle_id].status == VehicleStatus.EN_ROUTE


def test_unknown_camp_raises_error() -> None:
    world = World()
    orch = Orchestrator(world)
    try:
        orch.handle_request(
            RequestCreate(camp_id="camp_unknown", item=ItemType.WATER, quantity=10, urgency=2)
        )
        assert False, "Expected UnknownCampError"
    except UnknownCampError:
        pass


def test_large_request_splits_across_vehicles() -> None:
    world = World()
    orch = Orchestrator(world)

    # 1200 water exceeds max single vehicle capacity (800) and requires splitting
    orders = orch.handle_request(
        RequestCreate(camp_id="camp_aluva", item=ItemType.WATER, quantity=1200, urgency=5)
    )
    assert len(orders) >= 2
    assert sum(o.quantity for o in orders) == 1200
    assert len({o.vehicle_id for o in orders}) == len(orders)


def test_flood_triggers_reroute_and_ticks_deliver_order() -> None:
    world = World()
    orch = Orchestrator(world)

    orders = orch.handle_request(
        RequestCreate(camp_id="camp_aluva", item=ItemType.MEDICINE, quantity=200, urgency=4)
    )
    order = orders[0]
    original_dist = order.distance_km

    # Advance 1 tick so vehicle moves kochi -> ernakulam and loads cargo
    orch.tick()
    assert order.status == OrderStatus.LOADED
    assert world.vehicles[order.vehicle_id].node_id == "ernakulam"

    # Trigger Periyar flood cutting road_edappally_aluva
    blocked = orch.trigger_hazard(DEMO_FLOOD_HAZARD)
    assert "road_edappally_aluva" in blocked
    assert order.reroutes == 1
    assert order.distance_km > original_dist
    assert order.status == OrderStatus.LOADED

    # Advance ticks until delivered
    for _ in range(10):
        if order.status == OrderStatus.DELIVERED:
            break
        orch.tick()

    assert order.status == OrderStatus.DELIVERED
    assert world.vehicles[order.vehicle_id].status == VehicleStatus.IDLE
    assert world.vehicles[order.vehicle_id].node_id == "aluva"


def test_stock_exhaustion_logs_shortfall() -> None:
    world = World()
    orch = Orchestrator(world)

    # Total medicine across all suppliers is 400 + 180 + 0 + 100 = 680
    orders = orch.handle_request(
        RequestCreate(camp_id="camp_aluva", item=ItemType.MEDICINE, quantity=1000, urgency=5)
    )
    assert sum(o.quantity for o in orders) == 680
    assert any(e.action == "SHORTFALL" for e in world.events)


def test_clearing_hazard_retries_stalled_orders() -> None:
    world = World()
    orch = Orchestrator(world)

    orders = orch.handle_request(
        RequestCreate(camp_id="camp_aluva", item=ItemType.MEDICINE, quantity=200, urgency=4)
    )
    order = orders[0]

    # Isolate aluva completely so the order stalls
    cutoff = Hazard(
        id="haz_total_aluva",
        name="Total Aluva Cutoff",
        coordinates=[
            (10.090, 76.345),
            (10.090, 76.370),
            (10.110, 76.370),
            (10.110, 76.345),
        ],
        active=True,
    )
    orch.trigger_hazard(cutoff)
    assert order.status == OrderStatus.STALLED
    assert any(e.action == "ORDER_STALLED" for e in world.events)

    # Clearing hazards should automatically resume the stalled order
    orch.clear_hazards()
    assert order.status in (OrderStatus.DISPATCHED, OrderStatus.LOADED)
    assert any(e.action == "ORDER_RESUMED" for e in world.events)


def test_llm_fallback_and_mocked_client() -> None:
    # 1) No key -> deterministic fallback, no network calls
    no_key_narrator = GeminiNarrator(api_key="")
    msg = no_key_narrator.explain_dispatch(
        {
            "vehicle": "Rescue Van Alpha",
            "supplier": "Ernakulam Central Depot",
            "camp": "Aluva Relief Camp",
            "quantity": 200,
            "item": "medicine",
            "distance_km": 18.6,
            "urgency": 4,
            "eta_minutes": 43,
        }
    )
    assert "Rescue Van Alpha" in msg
    assert "200 medicine" in msg

    # 2) Failing mocked client -> deterministic fallback
    failing_client = SimpleNamespace(models=_FailingGeminiModels())
    failing_narrator = GeminiNarrator(api_key="test-key", client=failing_client)
    fallback_msg = failing_narrator.explain_reroute(
        {
            "vehicle": "Rescue Van Alpha",
            "camp": "Aluva Relief Camp",
            "old_distance_km": 18.6,
            "new_distance_km": 37.5,
            "hop_count": 3,
            "eta_minutes": 79,
        }
    )
    assert "Re-routed Rescue Van Alpha" in fallback_msg

    # 3) Working mocked client -> returns <= 2 sentences from Gemini
    fake_models = _FakeGeminiModels("First sentence. Second sentence. Third sentence ignored.")
    mock_narrator = GeminiNarrator(
        api_key="test-key", model="gemini-2.5-flash", client=SimpleNamespace(models=fake_models)
    )
    out = mock_narrator.explain_dispatch({"vehicle": "V1"})
    assert out == "First sentence. Second sentence."
    assert len(fake_models.calls) == 1
    assert fake_models.calls[0]["model"] == "gemini-2.5-flash"


def test_weather_cache_uses_ttl() -> None:
    calls = 0

    class _MockHttpClient:
        def get(self, url: str, timeout: float = 5.0):
            nonlocal calls
            calls += 1
            return SimpleNamespace(
                raise_for_status=lambda: None,
                json=lambda: {"current": {"precipitation": 14.2}},
            )

    wc = WeatherClient(ttl_seconds=300, http_client=_MockHttpClient())
    first = wc.scan()
    second = wc.scan()
    assert calls == 1
    assert first.cached is False
    assert first.heavy_rain is True
    assert second.cached is True
    assert second.precipitation_mm == 14.2
