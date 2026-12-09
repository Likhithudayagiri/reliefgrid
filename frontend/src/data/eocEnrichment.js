/**
 * Deterministic enterprise telemetry enrichment derived from live WorldState.
 * Keeps all backend contracts unchanged while providing rich EOC metadata.
 */

export const VEHICLE_PROFILES = {
  veh_1: {
    driver: 'Capt. Arjun Nair',
    callsign: 'ALPHA-01',
    fuelPct: 86,
    health: 'Optimal',
    maintenanceStatus: 'Cleared (12d ago)',
    baseSpeedKmh: 54,
  },
  veh_2: {
    driver: 'Priya Menon',
    callsign: 'BRAVO-02',
    fuelPct: 78,
    health: 'Optimal',
    maintenanceStatus: 'Cleared (5d ago)',
    baseSpeedKmh: 48,
  },
  veh_3: {
    driver: 'Vikram Das',
    callsign: 'CHARLIE-03',
    fuelPct: 92,
    health: 'Optimal',
    maintenanceStatus: 'Cleared (3d ago)',
    baseSpeedKmh: 62,
  },
  veh_4: {
    driver: 'Meera Krishnan',
    callsign: 'DELTA-04',
    fuelPct: 71,
    health: 'Service Due (400 km)',
    maintenanceStatus: 'Scheduled',
    baseSpeedKmh: 42,
  },
};

export const SUPPLIER_PROFILES = {
  sup_ernakulam: {
    healthScore: 96,
    reliabilityScore: 98,
    deliverySpeed: 'Fast (38 min avg)',
    avgResponseMin: 6,
    restockPrediction: 'Restock convoy in 4.5 hrs',
  },
  sup_kochi: {
    healthScore: 94,
    reliabilityScore: 95,
    deliverySpeed: 'High-Volume (44 min avg)',
    avgResponseMin: 8,
    restockPrediction: 'Port barge arrival in 3.0 hrs',
  },
  sup_kakkanad: {
    healthScore: 91,
    reliabilityScore: 93,
    deliverySpeed: 'Rapid (32 min avg)',
    avgResponseMin: 5,
    restockPrediction: 'Scheduled replenishment at 18:00',
  },
  sup_perumbavoor: {
    healthScore: 89,
    reliabilityScore: 92,
    deliverySpeed: 'Regional (46 min avg)',
    avgResponseMin: 9,
    restockPrediction: 'Agri reserve stable for 14 hrs',
  },
};

export const INCIDENT_PRESETS = [
  { id: 'flood', label: 'Flood', severity: 'critical', triggersBackendFlood: true, summary: 'Periyar River overflow cutting NH544 Aluva Bridge corridor.' },
  { id: 'cyclone', label: 'Cyclone', severity: 'critical', triggersBackendWeather: true, summary: 'Coastal cyclonic squall warning (72 km/h gusts) near Kochi Port.' },
  { id: 'earthquake', label: 'Earthquake', severity: 'critical', backendHazardKind: 'earthquake', summary: 'M4.4 tremor reported along Periyar fault; Paravur-Aluva bridge span closed.' },
  { id: 'bridge_collapse', label: 'Bridge Collapse', severity: 'critical', triggersBackendFlood: true, summary: 'Span damage detected on NH544 crossing; heavy vehicles diverted.' },
  { id: 'landslide', label: 'Landslide', severity: 'warning', backendHazardKind: 'landslide', summary: 'Slope instability cutting MC Road South between Perumbavoor & Muvattupuzha.' },
  { id: 'fire', label: 'Fire', severity: 'critical', summary: 'Industrial warehouse thermal anomaly near Kakkanad logistics sector.' },
  { id: 'medical_emergency', label: 'Medical Emergency', severity: 'critical', summary: 'Acute triage surge at Aluva & Paravur camps; medicine prioritized.' },
  { id: 'chemical_spill', label: 'Chemical Spill', severity: 'warning', summary: 'Containment perimeter around Kochi Port industrial berth.' },
  { id: 'power_failure', label: 'Power Failure', severity: 'warning', summary: 'Substation trip affecting Edappally grid; backup generators active.' },
  { id: 'comm_failure', label: 'Communication Failure', severity: 'warning', summary: 'Cellular backhaul degradation in North Paravur sector; VHF relay active.' },
];

export const AGENT_DEFINITIONS = [
  {
    key: 'Orchestrator',
    title: 'Coordinator Agent',
    role: 'End-to-end mission lifecycle, shortfall resolution & swarm delegation',
    executionMode: 'Deterministic Lock',
  },
  {
    key: 'HazardAgent',
    title: 'Hazard Agent',
    role: 'Shapely polygon intersection & Open-Meteo rainfall monitoring',
    executionMode: 'Shapely + Open-Meteo',
  },
  {
    key: 'InventoryAgent',
    title: 'Inventory Agent',
    role: 'Hazard-free depot ranking & atomic relief stock reservation',
    executionMode: 'Deterministic Graph',
  },
  {
    key: 'FleetAgent',
    title: 'Fleet Agent',
    role: 'Nearest-fit dispatch & automated multi-vehicle load splitting',
    executionMode: 'Deterministic Greedy',
  },
  {
    key: 'RoutingAgent',
    title: 'Routing Agent',
    role: 'Hazard-free Dijkstra shortest path & autonomous re-planning',
    executionMode: 'Dijkstra + Gemini',
  },
  {
    key: 'DispatchAgent',
    title: 'Dispatch Agent',
    role: 'ETA calculation, telemetry lock & Gemini Flash decision narration',
    executionMode: 'Gemini 6s + Fallback',
  },
];

export function buildRecommendations(worldState, incidents = []) {
  if (!worldState) return [];
  const recs = [];
  const blockedEdges = worldState.edges.filter((e) => e.blocked);
  const stalledOrders = worldState.orders.filter((o) => o.status === 'stalled');
  const activeOrders = worldState.orders.filter((o) => o.status !== 'delivered');
  const idleVehicles = worldState.vehicles.filter((v) => v.status === 'idle');

  if (blockedEdges.length > 0) {
    recs.push({
      id: 'rec-alt-route',
      title: 'Open Alternate Route via Perumbavoor Bypass',
      priority: 'critical',
      confidence: 97,
      actionLabel: 'Inspect Corridor',
      targetView: 'command',
      explanation: `${blockedEdges.map((e) => e.name).join(', ')} blocked by active hazard. RoutingAgent recommends shifting northbound medical and water convoys through Kakkanad → Perumbavoor → Aluva.`,
    });
  }

  if (stalledOrders.length > 0) {
    recs.push({
      id: 'rec-clear-stalled',
      title: `Resolve ${stalledOrders.length} Stalled Convoy(s)`,
      priority: 'critical',
      confidence: 96,
      actionLabel: 'Clear Flood Hazard',
      actionType: 'clear_flood',
      explanation: `Order(s) ${stalledOrders.map((o) => o.id.toUpperCase()).join(', ')} are isolated by hazard polygons. Clearing resolved hazards will automatically resume dispatch.`,
    });
  }

  const ernakulamMed = worldState.suppliers.find((s) => s.id === 'sup_ernakulam')?.stock?.medicine ?? 0;
  if (ernakulamMed < 250) {
    recs.push({
      id: 'rec-med-alloc',
      title: 'Increase Medicine Allocation from Kochi Port',
      priority: 'high',
      confidence: 93,
      actionLabel: 'View Suppliers',
      targetView: 'suppliers',
      explanation: `Ernakulam Central Depot medicine stock is down to ${ernakulamMed} units. Rebalance reserves from Kochi Port Warehouse to prevent camp shortfall.`,
    });
  }

  if (idleVehicles.length > 0 && activeOrders.length === 0) {
    recs.push({
      id: 'rec-preposition',
      title: `Pre-position ${idleVehicles[0].name} Near High-Density Camp`,
      priority: 'medium',
      confidence: 91,
      actionLabel: 'Open Fleet View',
      targetView: 'fleet',
      explanation: `${idleVehicles.length} fleet units are currently idle. North Paravur Shelter (620 residents) and Aluva Camp (480 residents) represent peak corridor demand.`,
    });
  }

  if (worldState.weather?.heavy_rain || incidents.some((i) => i.id === 'cyclone')) {
    recs.push({
      id: 'rec-delay-rain',
      title: 'Apply Heavy-Rain Speed Buffer on Low-Lying Bridges',
      priority: 'high',
      confidence: 94,
      actionLabel: 'Open Weather Radar',
      targetView: 'weather',
      explanation: `Elevated rainfall (${worldState.weather?.precipitation_mm ?? 14.2} mm) increases Periyar crossing risk. Maintain 15% ETA buffer and monitor HazardAgent alerts.`,
    });
  }

  if (recs.length === 0) {
    recs.push({
      id: 'rec-optimal',
      title: 'Corridor Operating at Optimal Readiness',
      priority: 'normal',
      confidence: 99,
      actionLabel: 'View Analytics',
      targetView: 'analytics',
      explanation: 'All 14 regional corridor roads are open and multi-agent dispatch capacity is balanced across 4 regional depots.',
    });
  }

  return recs;
}
