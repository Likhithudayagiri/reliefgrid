"""Deterministic geographic routing and hazard-intersection logic."""

from __future__ import annotations

import heapq
import math
from typing import Iterable

from shapely.geometry import LineString, Polygon

from app.models import Hazard, Node, RoadEdge

EARTH_RADIUS_KM = 6371.0


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 2)


def edge_intersects_hazard(
    from_node: Node,
    to_node: Node,
    hazard: Hazard,
) -> bool:
    """Return True if a road segment intersects an active hazard polygon."""
    if not hazard.active or len(hazard.coordinates) < 3:
        return False
    road_line = LineString([(from_node.lon, from_node.lat), (to_node.lon, to_node.lat)])
    polygon = Polygon([(lon, lat) for lat, lon in hazard.coordinates])
    return bool(road_line.intersects(polygon))


def compute_blocked_edges(
    nodes: dict[str, Node],
    edges: Iterable[RoadEdge],
    hazards: Iterable[Hazard],
) -> set[str]:
    """Recompute each edge's blocked flag against active hazards and return blocked IDs."""
    active_hazards = [h for h in hazards if h.active]
    blocked_ids: set[str] = set()
    for edge in edges:
        u = nodes[edge.from_node]
        v = nodes[edge.to_node]
        is_blocked = any(edge_intersects_hazard(u, v, h) for h in active_hazards)
        edge.blocked = is_blocked
        if is_blocked:
            blocked_ids.add(edge.id)
    return blocked_ids


def dijkstra(
    nodes: dict[str, Node],
    edges: Iterable[RoadEdge],
    start_id: str,
    goal_id: str,
) -> tuple[list[str], float] | None:
    """Find the shortest hazard-free path between two nodes using Dijkstra's algorithm.

    Returns (node_path, total_distance_km) or None if no unblocked path exists.
    """
    if start_id not in nodes or goal_id not in nodes:
        return None
    if start_id == goal_id:
        return ([start_id], 0.0)

    adjacency: dict[str, list[tuple[str, float]]] = {nid: [] for nid in nodes}
    for edge in edges:
        if edge.blocked:
            continue
        adjacency[edge.from_node].append((edge.to_node, edge.distance_km))
        adjacency[edge.to_node].append((edge.from_node, edge.distance_km))

    heap: list[tuple[float, str]] = [(0.0, start_id)]
    dist: dict[str, float] = {start_id: 0.0}
    prev: dict[str, str] = {}
    visited: set[str] = set()

    while heap:
        cur_dist, u = heapq.heappop(heap)
        if u in visited:
            continue
        visited.add(u)
        if u == goal_id:
            path: list[str] = []
            curr: str | None = goal_id
            while curr is not None:
                path.append(curr)
                curr = prev.get(curr)
            path.reverse()
            return (path, round(cur_dist, 2))

        for neighbor, weight in adjacency[u]:
            if neighbor in visited:
                continue
            cand = cur_dist + weight
            if cand < dist.get(neighbor, float("inf")):
                dist[neighbor] = cand
                prev[neighbor] = u
                heapq.heappush(heap, (cand, neighbor))

    return None


def path_has_blocked_edge(
    path: list[str],
    edges: Iterable[RoadEdge],
) -> bool:
    """Return True if any consecutive node pair in path traverses a blocked edge."""
    if len(path) < 2:
        return False
    blocked_pairs: set[frozenset[str]] = {
        frozenset((e.from_node, e.to_node)) for e in edges if e.blocked
    }
    return any(
        frozenset((path[i], path[i + 1])) in blocked_pairs
        for i in range(len(path) - 1)
    )


def plan_pickup_delivery_route(
    nodes: dict[str, Node],
    edges: Iterable[RoadEdge],
    vehicle_node_id: str,
    supplier_node_id: str,
    camp_node_id: str,
) -> tuple[list[str], float] | None:
    """Plan a full safe route: vehicle -> supplier (pickup) -> camp (delivery)."""
    edge_list = list(edges)
    leg_pickup = dijkstra(nodes, edge_list, vehicle_node_id, supplier_node_id)
    if leg_pickup is None:
        return None
    leg_delivery = dijkstra(nodes, edge_list, supplier_node_id, camp_node_id)
    if leg_delivery is None:
        return None

    full_path = leg_pickup[0] + leg_delivery[0][1:]
    total_km = round(leg_pickup[1] + leg_delivery[1], 2)
    return (full_path, total_km)
