"""Vercel Python ASGI entrypoint exposing the FastAPI application."""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Serverless functions cannot sustain an infinite background tick loop.
os.environ.setdefault("TICK_SECONDS", "0")

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402,F401
