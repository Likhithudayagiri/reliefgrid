"""Base class shared by all specialized emergency logistics agents."""

from __future__ import annotations

from app.models import AgentEvent
from app.world import World


class BaseAgent:
    """Base agent with shared World access and event logging."""

    name: str = "Agent"

    def __init__(self, world: World) -> None:
        self.world = world

    def log(self, action: str, reasoning: str) -> AgentEvent:
        """Append an auditable event to the shared World event log."""
        return self.world.record_event(agent=self.name, action=action, reasoning=reasoning)
