"""Inventory Agent: ranks safe reachable suppliers and reserves stock."""

from __future__ import annotations

from app.agents.base import BaseAgent
from app.models import ItemType, Supplier
from app.routing import dijkstra


class InventoryAgent(BaseAgent):
    """Finds suppliers holding requested items with hazard-free camp routes."""

    name = "InventoryAgent"

    def rank_suppliers(
        self,
        item: ItemType,
        camp_node_id: str,
    ) -> list[tuple[Supplier, float]]:
        """Return suppliers with positive stock and safe routes, sorted nearest first."""
        with self.world.lock:
            candidates: list[tuple[Supplier, float]] = []
            for supplier in self.world.suppliers.values():
                if supplier.stock.get(item, 0) <= 0:
                    continue
                route = dijkstra(
                    self.world.nodes,
                    self.world.edges,
                    supplier.node_id,
                    camp_node_id,
                )
                if route is not None:
                    candidates.append((supplier, route[1]))

            candidates.sort(key=lambda pair: (pair[1], pair[0].id))
            return candidates

    def reserve_stock(
        self,
        supplier_id: str,
        item: ItemType,
        quantity: int,
    ) -> int:
        """Atomically reserve up to `quantity` units from `supplier_id`."""
        with self.world.lock:
            supplier = self.world.suppliers[supplier_id]
            available = supplier.stock.get(item, 0)
            reserved = min(available, quantity)
            supplier.stock[item] = available - reserved
            self.world.bump_version()
            self.log(
                action="STOCK_RESERVED",
                reasoning=(
                    f"Reserved {reserved} {item.value} at {supplier.name} "
                    f"(remaining stock: {supplier.stock[item]})."
                ),
            )
            return reserved
