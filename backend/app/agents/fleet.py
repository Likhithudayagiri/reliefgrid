"""Fleet Agent: assigns the optimal idle vehicle for a supply pickup."""

from __future__ import annotations

from app.agents.base import BaseAgent
from app.models import Vehicle, VehicleStatus
from app.routing import dijkstra


class FleetAgent(BaseAgent):
    """Selects the nearest idle vehicle that fits the load, or largest reachable one."""

    name = "FleetAgent"

    def assign_vehicle(
        self,
        supplier_node_id: str,
        needed_qty: int,
    ) -> tuple[Vehicle, int] | None:
        """Choose an idle reachable vehicle and return `(vehicle, assigned_qty)`."""
        with self.world.lock:
            reachable: list[tuple[Vehicle, float]] = []
            for vehicle in self.world.vehicles.values():
                if vehicle.status != VehicleStatus.IDLE:
                    continue
                route = dijkstra(
                    self.world.nodes,
                    self.world.edges,
                    vehicle.node_id,
                    supplier_node_id,
                )
                if route is not None:
                    reachable.append((vehicle, route[1]))

            if not reachable:
                return None

            fitting = [(v, d) for v, d in reachable if v.capacity >= needed_qty]
            if fitting:
                fitting.sort(key=lambda pair: (pair[1], pair[0].capacity, pair[0].id))
                chosen, dist = fitting[0]
                assigned_qty = needed_qty
                mode = "full load"
            else:
                reachable.sort(key=lambda pair: (-pair[0].capacity, pair[1], pair[0].id))
                chosen, dist = reachable[0]
                assigned_qty = min(needed_qty, chosen.capacity)
                mode = "partial load split"

            self.log(
                action="VEHICLE_ASSIGNED",
                reasoning=(
                    f"Assigned {chosen.name} (cap {chosen.capacity}, {dist} km away) "
                    f"for {assigned_qty} units ({mode})."
                ),
            )
            return (chosen, assigned_qty)
