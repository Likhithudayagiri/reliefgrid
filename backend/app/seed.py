"""Simulated Kochi / Periyar corridor seed dataset for Kerala flood relief."""

from __future__ import annotations

from app.models import (
    Camp,
    Hazard,
    ItemType,
    Node,
    RoadEdge,
    Supplier,
    Vehicle,
    VehicleStatus,
)
from app.routing import haversine_km

DEMO_REGION_NAME = "Kochi / Periyar Corridor, Kerala (Simulated)"

# Demo flood polygon straddling the NH544 Periyar Bridge (edappally <-> aluva) ONLY.
DEMO_FLOOD_HAZARD = Hazard(
    id="haz_periyar_flood",
    name="Periyar River Overflow (Aluva Bridge)",
    kind="flood",
    coordinates=[
        (10.056, 76.322),
        (10.056, 76.348),
        (10.072, 76.348),
        (10.072, 76.322),
    ],
    active=True,
)

# Demo landslide polygon cutting MC Road South (perumbavoor <-> muvattupuzha) ONLY.
DEMO_LANDSLIDE_HAZARD = Hazard(
    id="haz_perumbavoor_landslide",
    name="Eastern Corridor Landslide (MC Road South)",
    kind="landslide",
    coordinates=[
        (10.045, 76.515),
        (10.045, 76.540),
        (10.062, 76.540),
        (10.062, 76.515),
    ],
    active=True,
)

# Demo seismic span damage polygon cutting Paravur-Aluva Link ONLY.
DEMO_EARTHQUAKE_HAZARD = Hazard(
    id="haz_paravur_seismic",
    name="Seismic Span Damage (Paravur-Aluva Link)",
    kind="earthquake",
    coordinates=[
        (10.115, 76.280),
        (10.115, 76.305),
        (10.130, 76.305),
        (10.130, 76.280),
    ],
    active=True,
)

SCENARIO_HAZARDS: dict[str, Hazard] = {
    "flood": DEMO_FLOOD_HAZARD,
    "landslide": DEMO_LANDSLIDE_HAZARD,
    "earthquake": DEMO_EARTHQUAKE_HAZARD,
}


def build_seed_nodes() -> dict[str, Node]:
    """Return the 9 regional towns/junctions along the Kochi-Periyar corridor."""
    raw = [
        Node(id="kochi", name="Kochi Port", lat=9.9674, lon=76.2670, kind="port"),
        Node(id="ernakulam", name="Ernakulam Junction", lat=9.9816, lon=76.2999, kind="town"),
        Node(id="kakkanad", name="Kakkanad Hub", lat=10.0159, lon=76.3419, kind="town"),
        Node(id="edappally", name="Edappally Junction", lat=10.0261, lon=76.3125, kind="junction"),
        Node(id="aluva", name="Aluva", lat=10.1004, lon=76.3570, kind="town"),
        Node(id="paravur", name="North Paravur", lat=10.1446, lon=76.2271, kind="town"),
        Node(id="angamaly", name="Angamaly", lat=10.1960, lon=76.3860, kind="town"),
        Node(id="perumbavoor", name="Perumbavoor", lat=10.1151, lon=76.4770, kind="town"),
        Node(id="muvattupuzha", name="Muvattupuzha", lat=9.9894, lon=76.5790, kind="town"),
    ]
    return {node.id: node for node in raw}


def build_seed_edges(nodes: dict[str, Node]) -> list[RoadEdge]:
    """Return 14 undirected corridor roads with haversine distances."""
    specs = [
        ("road_kochi_ernakulam", "kochi", "ernakulam", "Willingdon Bridge"),
        ("road_ernakulam_edappally", "ernakulam", "edappally", "MG Road - NH66"),
        ("road_ernakulam_kakkanad", "ernakulam", "kakkanad", "Seaport-Airport Rd"),
        ("road_edappally_kakkanad", "edappally", "kakkanad", "Civil Line Rd"),
        ("road_edappally_aluva", "edappally", "aluva", "NH544 Periyar Bridge"),
        ("road_edappally_paravur", "edappally", "paravur", "NH66 Paravur Hwy"),
        ("road_paravur_aluva", "paravur", "aluva", "Paravur-Aluva Link"),
        ("road_paravur_angamaly", "paravur", "angamaly", "North Corridor Rd"),
        ("road_aluva_angamaly", "aluva", "angamaly", "NH544 North"),
        ("road_aluva_perumbavoor", "aluva", "perumbavoor", "Aluva-Perumbavoor Rd"),
        ("road_kakkanad_perumbavoor", "kakkanad", "perumbavoor", "Kizhakkambalam Bypass"),
        ("road_angamaly_perumbavoor", "angamaly", "perumbavoor", "MC Road North"),
        ("road_perumbavoor_muvattupuzha", "perumbavoor", "muvattupuzha", "MC Road South"),
        ("road_kakkanad_muvattupuzha", "kakkanad", "muvattupuzha", "Tripunithura-Muvattupuzha Rd"),
    ]
    edges: list[RoadEdge] = []
    for edge_id, u_id, v_id, name in specs:
        u = nodes[u_id]
        v = nodes[v_id]
        edges.append(
            RoadEdge(
                id=edge_id,
                from_node=u_id,
                to_node=v_id,
                name=name,
                distance_km=haversine_km(u.lat, u.lon, v.lat, v.lon),
                blocked=False,
            )
        )
    return edges


def build_seed_suppliers() -> dict[str, Supplier]:
    """Return 4 regional suppliers with varied stock across all 4 relief items."""
    raw = [
        Supplier(
            id="sup_ernakulam",
            name="Ernakulam Central Depot",
            node_id="ernakulam",
            stock={
                ItemType.MEDICINE: 400,
                ItemType.WATER: 500,
                ItemType.FOOD: 450,
                ItemType.BLANKETS: 250,
            },
        ),
        Supplier(
            id="sup_kochi",
            name="Kochi Port Warehouse",
            node_id="kochi",
            stock={
                ItemType.MEDICINE: 280,
                ItemType.WATER: 1200,
                ItemType.FOOD: 950,
                ItemType.BLANKETS: 600,
            },
        ),
        Supplier(
            id="sup_kakkanad",
            name="Kakkanad Logistics Hub",
            node_id="kakkanad",
            stock={
                ItemType.MEDICINE: 0,
                ItemType.WATER: 700,
                ItemType.FOOD: 650,
                ItemType.BLANKETS: 400,
            },
        ),
        Supplier(
            id="sup_perumbavoor",
            name="Perumbavoor Regional Store",
            node_id="perumbavoor",
            stock={
                ItemType.MEDICINE: 0,
                ItemType.WATER: 850,
                ItemType.FOOD: 1100,
                ItemType.BLANKETS: 550,
            },
        ),
    ]
    return {sup.id: sup for sup in raw}


def build_seed_camps() -> dict[str, Camp]:
    """Return 4 disaster relief camps along the corridor."""
    raw = [
        Camp(id="camp_aluva", name="Aluva Relief Camp", node_id="aluva", population=480),
        Camp(id="camp_paravur", name="North Paravur Shelter", node_id="paravur", population=620),
        Camp(id="camp_angamaly", name="Angamaly High School Camp", node_id="angamaly", population=390),
        Camp(id="camp_muvattupuzha", name="Muvattupuzha Community Hall", node_id="muvattupuzha", population=510),
    ]
    return {camp.id: camp for camp in raw}


def build_seed_vehicles() -> dict[str, Vehicle]:
    """Return 4 vehicles with distinct capacities placed across the network."""
    raw = [
        Vehicle(
            id="veh_1",
            name="Rescue Van Alpha",
            node_id="kochi",
            capacity=300,
            status=VehicleStatus.IDLE,
        ),
        Vehicle(
            id="veh_2",
            name="Relief Truck Bravo",
            node_id="kakkanad",
            capacity=600,
            status=VehicleStatus.IDLE,
        ),
        Vehicle(
            id="veh_3",
            name="Medical Sprinter Charlie",
            node_id="muvattupuzha",
            capacity=250,
            status=VehicleStatus.IDLE,
        ),
        Vehicle(
            id="veh_4",
            name="Heavy Carrier Delta",
            node_id="perumbavoor",
            capacity=800,
            status=VehicleStatus.IDLE,
        ),
    ]
    return {veh.id: veh for veh in raw}
