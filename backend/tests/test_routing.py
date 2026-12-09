"""Phase 1 tests: haversine, hazard intersection, Dijkstra, and seed graph."""

from __future__ import annotations

from app.models import Hazard, ItemType
from app.routing import compute_blocked_edges, dijkstra, haversine_km, plan_pickup_delivery_route
from app.seed import DEMO_FLOOD_HAZARD
from app.world import World


def test_haversine_known_distance() -> None:
    # Kochi Port (9.9674, 76.2670) -> Ernakulam (9.9816, 76.2999) ~ 3.93 km
    dist = haversine_km(9.9674, 76.2670, 9.9816, 76.2999)
    assert 3.5 <= dist <= 4.5
    assert haversine_km(10.0, 76.3, 10.0, 76.3) == 0.0


def test_demo_hazard_blocks_only_intended_road() -> None:
    world = World()
    blocked = compute_blocked_edges(world.nodes, world.edges, [DEMO_FLOOD_HAZARD])
    assert blocked == {"road_edappally_aluva"}
    blocked_edges = [e for e in world.edges if e.blocked]
    assert len(blocked_edges) == 1
    assert blocked_edges[0].id == "road_edappally_aluva"


def test_dijkstra_avoids_blocked_edge_and_returns_none_when_cut_off() -> None:
    world = World()
    # Unblocked: ernakulam -> edappally -> aluva
    res = dijkstra(world.nodes, world.edges, "ernakulam", "aluva")
    assert res is not None
    path, dist = res
    assert path == ["ernakulam", "edappally", "aluva"]
    assert dist > 0

    # Block road_edappally_aluva via demo hazard -> forces detour
    compute_blocked_edges(world.nodes, world.edges, [DEMO_FLOOD_HAZARD])
    detour = dijkstra(world.nodes, world.edges, "ernakulam", "aluva")
    assert detour is not None
    detour_path, detour_dist = detour
    assert "edappally" not in detour_path or detour_path.index("aluva") != detour_path.index("edappally") + 1
    assert detour_dist > dist

    # Cut off aluva completely by blocking every road touching aluva
    cutoff_hazard = Hazard(
        id="haz_cutoff",
        name="Total Aluva Isolation",
        coordinates=[
            (10.090, 76.345),
            (10.090, 76.370),
            (10.110, 76.370),
            (10.110, 76.345),
        ],
        active=True,
    )
    compute_blocked_edges(world.nodes, world.edges, [cutoff_hazard])
    assert dijkstra(world.nodes, world.edges, "ernakulam", "aluva") is None


def test_seed_200_medicine_route_uses_edappally_aluva_bridge() -> None:
    world = World()
    # Rescue Van Alpha at kochi -> Ernakulam Central Depot (400 medicine) -> Aluva camp
    assert world.suppliers["sup_ernakulam"].stock[ItemType.MEDICINE] >= 200
    route = plan_pickup_delivery_route(world.nodes, world.edges, "kochi", "ernakulam", "aluva")
    assert route is not None
    path, _ = route
    assert path == ["kochi", "ernakulam", "edappally", "aluva"]
