"""Routing Agent: plans hazard-free routes and re-plans active/stalled orders."""

from __future__ import annotations

from app.agents.base import BaseAgent
from app.llm import GeminiNarrator
from app.models import Order, OrderStatus
from app.routing import (
    dijkstra,
    path_has_blocked_edge,
    plan_pickup_delivery_route,
)


def estimate_eta_minutes(distance_km: float, hop_count: int) -> int:
    """Estimate travel ETA in minutes from distance and node transitions."""
    return max(4, round(distance_km * 2.0 + max(0, hop_count - 1) * 2))


class RoutingAgent(BaseAgent):
    """Plans safe routes and autonomously re-routes or stalls affected orders."""

    name = "RoutingAgent"

    def plan_route(
        self,
        vehicle_node_id: str,
        supplier_node_id: str,
        camp_node_id: str,
    ) -> tuple[list[str], float] | None:
        """Plan a safe vehicle -> supplier -> camp path."""
        with self.world.lock:
            result = plan_pickup_delivery_route(
                self.world.nodes,
                self.world.edges,
                vehicle_node_id,
                supplier_node_id,
                camp_node_id,
            )
            if result is None:
                self.log(
                    action="ROUTE_BLOCKED",
                    reasoning=(
                        f"No hazard-free route from {vehicle_node_id} via "
                        f"{supplier_node_id} to {camp_node_id}."
                    ),
                )
                return None

            path, dist_km = result
            self.log(
                action="ROUTE_PLANNED",
                reasoning=(
                    f"Safe route planned ({dist_km} km, {len(path) - 1} hops): "
                    f"{' -> '.join(path)}."
                ),
            )
            return result

    def replan_active_orders(self, narrator: GeminiNarrator) -> list[Order]:
        """Re-evaluate all non-delivered orders after a hazard change."""
        updated: list[Order] = []
        with self.world.lock:
            for order in self.world.orders.values():
                if order.status == OrderStatus.DELIVERED:
                    continue

                vehicle = self.world.vehicles[order.vehicle_id]
                supplier = self.world.suppliers[order.supplier_id]
                camp = self.world.camps[order.camp_id]
                remaining = order.path[order.path_index :]

                if order.status != OrderStatus.STALLED and not path_has_blocked_edge(
                    remaining, self.world.edges
                ):
                    continue

                old_distance = order.distance_km
                if order.loaded_cargo:
                    new_route = dijkstra(
                        self.world.nodes,
                        self.world.edges,
                        vehicle.node_id,
                        camp.node_id,
                    )
                else:
                    new_route = plan_pickup_delivery_route(
                        self.world.nodes,
                        self.world.edges,
                        vehicle.node_id,
                        supplier.node_id,
                        camp.node_id,
                    )

                if new_route is None:
                    if order.status != OrderStatus.STALLED:
                        order.status = OrderStatus.STALLED
                        order.explanation = (
                            f"Order stalled at {vehicle.node_id}: all routes to "
                            f"{camp.name} are blocked. Escalated to coordinator."
                        )
                        self.world.bump_version()
                        self.log(
                            action="ORDER_STALLED",
                            reasoning=(
                                f"{order.id} ({vehicle.name}) stalled at {vehicle.node_id}; "
                                f"no safe path to {camp.name}. Escalated to human coordinator."
                            ),
                        )
                        updated.append(order)
                    continue

                new_path, new_dist = new_route
                was_stalled = order.status == OrderStatus.STALLED
                order.path = new_path
                order.path_index = 0
                order.distance_km = new_dist
                order.eta_minutes = estimate_eta_minutes(new_dist, len(new_path))
                order.status = (
                    OrderStatus.LOADED if order.loaded_cargo else OrderStatus.DISPATCHED
                )
                order.reroutes += 1

                facts = {
                    "order_id": order.id,
                    "vehicle": vehicle.name,
                    "camp": camp.name,
                    "item": order.item.value,
                    "quantity": order.quantity,
                    "old_distance_km": old_distance,
                    "new_distance_km": new_dist,
                    "hop_count": max(0, len(new_path) - 1),
                    "eta_minutes": order.eta_minutes,
                    "resumed_from_stalled": was_stalled,
                }
                explanation = narrator.explain_reroute(facts)
                order.explanation = explanation
                self.world.bump_version()
                action = "ORDER_RESUMED" if was_stalled else "ORDER_REROUTED"
                self.log(
                    action=action,
                    reasoning=(
                        f"{order.id} re-routed from {old_distance} km to {new_dist} km "
                        f"({' -> '.join(new_path)}). {explanation}"
                    ),
                )
                updated.append(order)

        return updated
