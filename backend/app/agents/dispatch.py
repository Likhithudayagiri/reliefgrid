"""Dispatch Agent: creates orders, assigns vehicle state, and narrates via Gemini."""

from __future__ import annotations

from datetime import datetime, timezone

from app.agents.base import BaseAgent
from app.agents.routing_agent import estimate_eta_minutes
from app.llm import GeminiNarrator
from app.models import (
    Camp,
    ItemType,
    Order,
    OrderStatus,
    Supplier,
    Vehicle,
    VehicleStatus,
)


class DispatchAgent(BaseAgent):
    """Finalizes orders, computes ETAs, and records Gemini dispatch narratives."""

    name = "DispatchAgent"

    def create_order(
        self,
        camp: Camp,
        supplier: Supplier,
        vehicle: Vehicle,
        item: ItemType,
        quantity: int,
        urgency: int,
        path: list[str],
        distance_km: float,
        narrator: GeminiNarrator,
    ) -> Order:
        """Persist a new relief order, mark vehicle en route, and narrate."""
        eta = estimate_eta_minutes(distance_km, len(path))
        facts = {
            "camp": camp.name,
            "supplier": supplier.name,
            "vehicle": vehicle.name,
            "item": item.value,
            "quantity": quantity,
            "urgency": urgency,
            "distance_km": distance_km,
            "eta_minutes": eta,
            "hops": max(0, len(path) - 1),
        }
        explanation = narrator.explain_dispatch(facts)

        with self.world.lock:
            order_id = self.world.next_order_id()
            already_at_supplier = vehicle.node_id == supplier.node_id
            order = Order(
                id=order_id,
                camp_id=camp.id,
                supplier_id=supplier.id,
                vehicle_id=vehicle.id,
                item=item,
                quantity=quantity,
                urgency=urgency,
                status=OrderStatus.LOADED if already_at_supplier else OrderStatus.DISPATCHED,
                path=list(path),
                path_index=0,
                distance_km=distance_km,
                eta_minutes=eta,
                reroutes=0,
                loaded_cargo=already_at_supplier,
                explanation=explanation,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
            self.world.orders[order_id] = order
            vehicle.status = VehicleStatus.EN_ROUTE
            vehicle.current_order_id = order_id
            self.world.bump_version()
            self.log(
                action="ORDER_DISPATCHED",
                reasoning=(
                    f"{order.id}: {vehicle.name} dispatched for {quantity} {item.value} "
                    f"to {camp.name} (ETA {eta} min). {explanation}"
                ),
            )
            return order
