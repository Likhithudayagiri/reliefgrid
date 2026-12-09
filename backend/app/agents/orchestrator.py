"""Orchestrator: coordinates request lifecycle, simulation ticks, and re-planning."""

from __future__ import annotations

from app.agents.base import BaseAgent
from app.agents.dispatch import DispatchAgent
from app.agents.fleet import FleetAgent
from app.agents.hazard import HazardAgent
from app.agents.inventory import InventoryAgent
from app.agents.routing_agent import RoutingAgent, estimate_eta_minutes
from app.llm import GeminiNarrator
from app.models import (
    Hazard,
    Order,
    OrderStatus,
    RequestCreate,
    VehicleStatus,
    WeatherSummary,
)
from app.routing import path_has_blocked_edge
from app.weather import WeatherClient
from app.world import World


class UnknownCampError(KeyError):
    """Raised when a supply request references a non-existent camp_id."""


class Orchestrator(BaseAgent):
    """Owns the MONITOR -> PLAN -> DISPATCH -> RE-PLAN emergency logistics loop."""

    name = "Orchestrator"

    def __init__(
        self,
        world: World,
        narrator: GeminiNarrator | None = None,
        weather_client: WeatherClient | None = None,
    ) -> None:
        super().__init__(world)
        self.narrator = narrator or GeminiNarrator()
        self.weather_client = weather_client or WeatherClient()
        self.hazard_agent = HazardAgent(world)
        self.inventory_agent = InventoryAgent(world)
        self.fleet_agent = FleetAgent(world)
        self.routing_agent = RoutingAgent(world)
        self.dispatch_agent = DispatchAgent(world)

    def handle_request(self, req: RequestCreate) -> list[Order]:
        """Fulfill a camp supply request across one or more suppliers/vehicles."""
        with self.world.lock:
            camp = self.world.camps.get(req.camp_id)
            if camp is None:
                raise UnknownCampError(f"Unknown camp_id: {req.camp_id}")

            self.log(
                action="REQUEST_RECEIVED",
                reasoning=(
                    f"Received urgency-{req.urgency} request for {req.quantity} "
                    f"{req.item.value} at {camp.name}."
                ),
            )

            created_orders: list[Order] = []
            remaining = req.quantity

            while remaining > 0:
                ranked = self.inventory_agent.rank_suppliers(req.item, camp.node_id)
                if not ranked:
                    self.log(
                        action="SHORTFALL",
                        reasoning=(
                            f"Shortfall of {remaining} {req.item.value} for {camp.name}: "
                            "no reachable supplier has remaining stock."
                        ),
                    )
                    break

                dispatched_this_round = False
                for supplier, _dist_to_camp in ranked:
                    available = supplier.stock.get(req.item, 0)
                    if available <= 0:
                        continue
                    needed_from_sup = min(remaining, available)
                    assignment = self.fleet_agent.assign_vehicle(
                        supplier.node_id, needed_from_sup
                    )
                    if assignment is None:
                        continue

                    vehicle, assigned_qty = assignment
                    route = self.routing_agent.plan_route(
                        vehicle.node_id, supplier.node_id, camp.node_id
                    )
                    if route is None:
                        continue

                    path, dist_km = route
                    reserved = self.inventory_agent.reserve_stock(
                        supplier.id, req.item, assigned_qty
                    )
                    if reserved <= 0:
                        continue

                    order = self.dispatch_agent.create_order(
                        camp=camp,
                        supplier=supplier,
                        vehicle=vehicle,
                        item=req.item,
                        quantity=reserved,
                        urgency=req.urgency,
                        path=path,
                        distance_km=dist_km,
                        narrator=self.narrator,
                    )
                    created_orders.append(order)
                    remaining -= reserved
                    dispatched_this_round = True
                    break

                if not dispatched_this_round:
                    self.log(
                        action="SHORTFALL",
                        reasoning=(
                            f"Shortfall of {remaining} {req.item.value} for {camp.name}: "
                            "no idle reachable vehicle available."
                        ),
                    )
                    break

            return created_orders

    def trigger_hazard(self, hazard: Hazard) -> set[str]:
        """Activate a hazard polygon and re-plan any affected orders."""
        with self.world.lock:
            blocked = self.hazard_agent.add_hazard(hazard)
            self.routing_agent.replan_active_orders(self.narrator)
            return blocked

    def clear_hazards(self) -> list[Order]:
        """Clear all hazards and retry stalled or detoured orders."""
        with self.world.lock:
            self.hazard_agent.clear_hazards()
            return self.routing_agent.replan_active_orders(self.narrator)

    def scan_weather(self) -> WeatherSummary:
        """Scan Open-Meteo rainfall via HazardAgent."""
        return self.hazard_agent.scan_weather(self.weather_client)

    def tick(self) -> list[Order]:
        """Advance each active vehicle by one road hop along its planned path."""
        progressed: list[Order] = []
        with self.world.lock:
            for order in self.world.orders.values():
                if order.status not in (OrderStatus.DISPATCHED, OrderStatus.LOADED):
                    continue

                remaining = order.path[order.path_index :]
                if path_has_blocked_edge(remaining, self.world.edges):
                    self.routing_agent.replan_active_orders(self.narrator)
                    continue

                if order.path_index >= len(order.path) - 1:
                    continue

                vehicle = self.world.vehicles[order.vehicle_id]
                supplier = self.world.suppliers[order.supplier_id]
                camp = self.world.camps[order.camp_id]

                order.path_index += 1
                vehicle.node_id = order.path[order.path_index]

                if vehicle.node_id == supplier.node_id and not order.loaded_cargo:
                    order.loaded_cargo = True
                    order.status = OrderStatus.LOADED
                    self.log(
                        action="CARGO_LOADED",
                        reasoning=(
                            f"{vehicle.name} loaded {order.quantity} {order.item.value} "
                            f"at {supplier.name} for {order.id}."
                        ),
                    )

                if order.path_index >= len(order.path) - 1:
                    order.status = OrderStatus.DELIVERED
                    order.eta_minutes = 0
                    vehicle.status = VehicleStatus.IDLE
                    vehicle.current_order_id = None
                    self.log(
                        action="ORDER_DELIVERED",
                        reasoning=(
                            f"{order.id}: {vehicle.name} delivered {order.quantity} "
                            f"{order.item.value} to {camp.name}."
                        ),
                    )
                else:
                    remaining_hops = len(order.path) - 1 - order.path_index
                    ratio = remaining_hops / max(1, len(order.path) - 1)
                    order.eta_minutes = estimate_eta_minutes(
                        round(order.distance_km * ratio, 2), remaining_hops + 1
                    )

                self.world.bump_version()
                progressed.append(order)

        return progressed
