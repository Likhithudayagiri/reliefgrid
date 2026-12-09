# ReliefGrid — Autonomous Emergency Response & Supply Chain Logistics Swarm

> **Simulated Data Notice:** All regional road topology, depot inventory levels, camp populations, and vehicle telemetry in the Kochi / Periyar corridor (Kerala) are simulated for deterministic demonstration and testing. Live rainfall is fetched from Open-Meteo (with a 5-minute TTL cache and safe fallback).

## 1. The Problem

During floods and severe weather disasters, road corridors fail dynamically, relief stocks are fragmented across regional warehouses, and displaced camps have urgent, shifting needs. Emergency coordinators need a resilient system that continuously monitors weather and vehicle state, matches supplies to reachable depots, plans hazard-free routes, and **autonomously re-plans active deliveries** the moment a road is cut.

**Core loop:** `MONITOR -> PLAN -> DISPATCH -> RE-PLAN`

---

## 2. Architecture

```mermaid
flowchart LR
    UI["React + Vite + Leaflet UI\n(SSE + Polling Fallback)"] -->|REST + EventSource| API["FastAPI Backend\n(Security Headers + Rate Limit)"]
    API --> ORCH["Orchestrator"]
    ORCH --> HAZ["HazardAgent\n(Shapely + Open-Meteo)"]
    ORCH --> INV["InventoryAgent\n(Stock Ranking & Reserve)"]
    ORCH --> FLT["FleetAgent\n(Nearest Fit / Split Load)"]
    ORCH --> RTE["RoutingAgent\n(Hazard-Free Dijkstra)"]
    ORCH --> DSP["DispatchAgent\n(Order + ETA)"]
    DSP --> GEM["Gemini Flash\n(google-genai SDK, 6s timeout + fallback)"]
    RTE --> GEM
    ORCH --> WORLD["World State (Lock-Guarded)\n+ Append-Only AgentEvent Log"]
    WORLD -->|"/api/stream (SSE)"| UI
```

---

## 3. Multi-Agent Swarm

| Agent | Module | Responsibility |
| --- | --- | --- |
| **Orchestrator** | `backend/app/agents/orchestrator.py` | Owns the request lifecycle, delegates across agents, logs `SHORTFALL` events, drives simulation ticks, and triggers re-planning. |
| **HazardAgent** | `backend/app/agents/hazard.py` | Activates/clears hazard polygons, computes blocked edges via Shapely, and scans Open-Meteo rainfall (5-min cache). |
| **InventoryAgent** | `backend/app/agents/inventory.py` | Ranks suppliers holding requested stock with a hazard-free path to the target camp (nearest first) and atomically reserves stock. |
| **FleetAgent** | `backend/app/agents/fleet.py` | Selects the nearest idle vehicle fitting the load, or the largest reachable idle vehicle for automatic multi-vehicle load splitting. |
| **RoutingAgent** | `backend/app/agents/routing_agent.py` | Plans `vehicle -> supplier -> camp` Dijkstra paths avoiding blocked edges; re-routes active orders or marks `stalled` and escalates; resumes stalled orders when hazards clear. |
| **DispatchAgent** | `backend/app/agents/dispatch.py` | Creates orders, computes ETAs, marks vehicles `en_route`, and calls Gemini for <=2-sentence grounded narration. |

---

## 4. Tech Stack & Folder Structure

- **Backend:** Python 3.12, FastAPI, Pydantic v2, Shapely, `httpx`, `google-genai`, `uvicorn`
- **Frontend:** React 18, Vite, Tailwind CSS v4, `@fontsource/inter`, `lucide-react`, Leaflet + OpenStreetMap tiles
- **Testing:** `pytest` (19 backend unit/integration tests) & `vitest` + `@testing-library/react` (7 frontend tests)

```text
RELIEFGRID/
├── Dockerfile
├── README.md
├── backend/
│   ├── app/
│   │   ├── agents/          # Orchestrator, Hazard, Inventory, Fleet, Routing, Dispatch
│   │   ├── main.py          # FastAPI REST, SSE (/api/stream), security middleware
│   │   ├── routing.py       # Haversine, Shapely intersection, hazard-free Dijkstra
│   │   ├── llm.py           # Gemini Flash narrator (6s timeout + fallback)
│   │   ├── weather.py       # Open-Meteo 5-min cached rainfall scanner
│   │   └── world.py         # Lock-guarded in-memory World state
│   └── tests/               # pytest unit + integration suite
└── frontend/
    └── src/
        ├── components/      # SidebarNav, HeaderBar, OrdersPanel, MapView, AgentLog, CommandPalette, ErrorBoundary
        ├── views/           # Lazy-loaded Agents, Fleet, Suppliers, Analytics, Weather, Replay, Reports
        └── utils/           # NL mission parser, report generators, formatters
```

---

## 5. Google Services Used

| Google Service | Where It Is Used | Why It Is Used |
| --- | --- | --- |
| **Gemini via Google AI Studio (`google-genai` SDK)** | `backend/app/llm.py` (`DispatchAgent` & `RoutingAgent`) | Generates concise (<=2 sentences) dispatch and re-route explanations grounded strictly in structured JSON facts, using `GEMINI_MODEL` with a 6s timeout and deterministic templated fallback. |
| **Google Cloud Run** | `Dockerfile` & `backend/app/main.py` (`/health`, `PORT`) | Hosts the single-container FastAPI + React app as a non-root container with `--min-instances 1 --max-instances 1` so in-memory state and SSE remain consistent. |
| **Google Cloud Logging** | `backend/app/logging_utils.py` | Emits single-line structured JSON logs (`severity`, `timestamp`, `message`, contextual fields) to `stdout` for native Cloud Logging ingestion. |
| **Google Secret Manager** *(optional / deploy)* | Cloud Run `--set-secrets GEMINI_API_KEY=...:latest` | Injects `GEMINI_API_KEY` securely at runtime without storing secrets in source control or container images. |
| **Google Cloud Firestore** *(documented upgrade path)* | `backend/app/world.py` docstring | Documented drop-in replacement for the lock-guarded in-memory `World` when scaling beyond a single Cloud Run instance. |

---

## 5. How to Run Locally

### Prerequisites
- Python 3.12+
- Node.js 20+

### 1) Configure environment
```bash
cp .env.example .env
# Optionally set GEMINI_API_KEY and RESET_TOKEN in .env
```

### 2) Build frontend & start backend (single-server mode)
```bash
cd frontend
npm install
npm run build
cd ../backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8080
```
Open http://localhost:8080

### Development mode (hot reload)
Terminal 1 (backend — set `VITE_API_TARGET=http://127.0.0.1:8080` if using port 8080, or run on `8090` to match the default Vite proxy):
```bash
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8090
```
Terminal 2 (frontend):
```bash
cd frontend
npm run dev
```

### Enterprise EOC Capabilities
- **Command Center**: Real-time dark GIS map (animated vehicles, hazard heatmaps, dashed red road closures, mission route highlighting), Dispatch Queue with Mission Details modal, Natural Language Mission Prompt (client-side deterministic parser), 10-preset Incident Simulator, AI Recommendation Engine, and `aria-live="polite"` Swarm Log.
- **Navigation (`Ctrl+K` Command Palette)**: Instant search and keyboard switching across **AI Agents**, **Fleet Ops**, **Suppliers**, **Analytics** (SVG charts), **Live Weather**, **Replay Mode**, and **Downloadable Reports** (JSON & Markdown briefings).

---

## 6. How to Run the Tests

### Backend unit & integration tests (one command)
```bash
cd backend && pytest
```

### Frontend accessibility & validation tests
```bash
cd frontend && npm test
```

---

## 7. 60-Second Demo Script

1. **Zero-setup launch:** Open the deployed URL. Observe the 9-town Kochi / Periyar corridor map, 4 regional depots, 4 camps, 4 idle vehicles, and the **Simulated Data** banner.
2. **Request Medicine (0:05):** In the top request form, keep **Aluva Relief Camp**, **Medicine**, Quantity **200**, Urgency **4**, and click **Dispatch relief**.
   - `InventoryAgent` selects **Ernakulam Central Depot**, `FleetAgent` assigns **Rescue Van Alpha**, `RoutingAgent` plots `Kochi Port -> Ernakulam Junction -> Edappally Junction -> Aluva`, and `DispatchAgent` narrates the dispatch.
3. **Trigger Flood (0:20):** Click **Trigger flood**.
   - `HazardAgent` activates the **Periyar River Overflow (Aluva Bridge)** polygon, turning **NH544 Periyar Bridge** dashed red.
   - `RoutingAgent` detects the blocked path and **visibly animates the re-route** around the flood (old polyline fades out, new detour draws in) while incrementing **Re-routes** and logging the old vs. new distance.
4. **Clear Flood & Deliver (0:45):** Click **Clear flood** (and optionally **Scan weather** to pull cached Open-Meteo rainfall). Roads reopen, any stalled orders resume, and vehicles complete delivery at Aluva Relief Camp.

---

## 8. Deployment (Google Cloud Run)

```bash
gcloud run deploy relief-swarm \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --min-instances 1 \
  --max-instances 1 \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash,RESET_TOKEN=replace-with-strong-token \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

Cloud Run health probe endpoint: `GET /health`

---

## 9. Assumptions & Limitations

- **Simulated Telemetry & Inventory:** Road speeds, depot inventory quantities, camp headcounts, and vehicle positions are seeded in-memory (`backend/app/seed.py`) rather than connected to live GPS/ERP hardware.
- **Ephemeral In-Memory State:** `World` lives in RAM behind a lock (`min-instances=1`, `max-instances=1`). A container restart resets the corridor to its initial seeded state.
- **Deterministic Routing Graph:** Routing uses a seeded 9-node, 14-edge corridor graph with Shapely polygon intersection so flood cutoffs and re-routes are deterministic and testable offline.

---

## 10. Production Hardening

- **Authentication & RBAC:** Add Firebase Auth / Google Identity Platform JWT verification on mutating endpoints with role-based access (`coordinator`, `dispatcher`, `supplier`, `driver`).
- **Persistent Shared State:** Swap the in-memory `World` store (`backend/app/world.py`) for Google Cloud Firestore transactions + Pub/Sub fan-out so Cloud Run can autoscale horizontally.
- **Real Telemetry Feeds:** Ingest live vehicle GPS via Cloud IoT / Pub/Sub, state disaster authority GeoJSON flood polygons, and warehouse ERP stock webhooks.
- **Secrets & Networking:** Store `GEMINI_API_KEY` and `RESET_TOKEN` in Google Secret Manager, enforce Cloud Armor WAF rate limits, and restrict Cloud Run ingress behind an HTTPS Load Balancer.
