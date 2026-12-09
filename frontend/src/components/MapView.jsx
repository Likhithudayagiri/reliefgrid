import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, MapPin, Radio, ShieldAlert, Truck, X } from 'lucide-react';
import { VEHICLE_PROFILES } from '../data/eocEnrichment.js';

function MapView({
  state,
  highlightedOrderId = null,
  onClearHighlight = () => {},
  incidents = [],
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef(null);
  const fadeLayerRef = useRef(null);
  const prevRoutesRef = useRef({});
  const fadeTimersRef = useRef([]);
  const vehiclePosRef = useRef({});
  const vehicleRafRef = useRef(0);

  const [layers, setLayers] = useState({
    hazards: true,
    heatmap: true,
    roads: true,
    routes: true,
    suppliers: true,
    camps: true,
    vehicles: true,
  });

  const toggleLayer = (key) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return undefined;
    }
    const map = L.map(containerRef.current, {
      center: [10.06, 76.35],
      zoom: 11,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    fadeLayerRef.current = L.layerGroup().addTo(map);
    layersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      if (vehicleRafRef.current) cancelAnimationFrame(vehicleRafRef.current);
      fadeTimersRef.current.forEach((tid) => clearTimeout(tid));
      fadeTimersRef.current = [];
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
      fadeLayerRef.current = null;
    };
  }, []);

  const nodeById = useMemo(
    () => Object.fromEntries(state.nodes.map((n) => [n.id, n])),
    [state.nodes]
  );

  // Smoothly pan map to highlighted mission route when selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !highlightedOrderId || typeof map.fitBounds !== 'function') {
      return;
    }
    const targetOrder = state.orders.find((o) => o.id === highlightedOrderId);
    if (!targetOrder) return;
    const coords = targetOrder.path
      .map((nid) => nodeById[nid])
      .filter(Boolean)
      .map((n) => [n.lat, n.lon]);
    if (coords.length >= 2) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      map.fitBounds(coords, { padding: [48, 48], animate: !reduced, maxZoom: 13 });
    }
  }, [highlightedOrderId, state.orders, nodeById]);

  useEffect(() => {
    const group = layersRef.current;
    const fadeGroup = fadeLayerRef.current;
    if (!group || !state) {
      return;
    }

    group.clearLayers();

    // 1. Hazard Heatmap radial rings
    if (layers.heatmap) {
      state.hazards
        .filter((h) => h.active)
        .forEach((hazard) => {
          const avgLat =
            hazard.coordinates.reduce((a, c) => a + c[0], 0) /
            hazard.coordinates.length;
          const avgLon =
            hazard.coordinates.reduce((a, c) => a + c[1], 0) /
            hazard.coordinates.length;
          L.circle([avgLat, avgLon], {
            radius: 3800,
            color: '#ef4444',
            weight: 0,
            fillColor: '#ef4444',
            fillOpacity: 0.16,
          }).addTo(group);
        });

      if (incidents.length > 0 && state.nodes.length > 0) {
        incidents.slice(0, 3).forEach((inc, idx) => {
          const targetNode = state.nodes[(idx * 2) % state.nodes.length];
          L.circle([targetNode.lat, targetNode.lon], {
            radius: 2600,
            color: '#f59e0b',
            weight: 1,
            fillColor: '#f59e0b',
            fillOpacity: 0.14,
          })
            .bindPopup(
              `<strong>Simulated Incident:</strong> ${inc.label}<br/>${inc.summary}`
            )
            .addTo(group);
        });
      }
    }

    // 2. Active hazard polygons
    if (layers.hazards) {
      state.hazards
        .filter((h) => h.active)
        .forEach((hazard) => {
          L.polygon(hazard.coordinates, {
            color: '#f87171',
            weight: 2,
            fillColor: '#dc2626',
            fillOpacity: 0.34,
          })
            .bindPopup(`<strong>Hazard:</strong> ${hazard.name}`)
            .addTo(group);
        });
    }

    // 3. Road edges + road closure indicators
    if (layers.roads) {
      state.edges.forEach((edge) => {
        const from = nodeById[edge.from_node];
        const to = nodeById[edge.to_node];
        if (!from || !to) return;

        L.polyline(
          [
            [from.lat, from.lon],
            [to.lat, to.lon],
          ],
          edge.blocked
            ? {
                color: '#f87171',
                weight: 4,
                dashArray: '8 6',
                opacity: 0.95,
              }
            : {
                color: '#94a3b8',
                weight: 2.5,
                opacity: 0.55,
              }
        )
          .bindPopup(
            `<strong>${edge.name}</strong> (${edge.distance_km} km) — ${
              edge.blocked ? 'CLOSED / BLOCKED by hazard' : 'Open'
            }`
          )
          .addTo(group);

        if (edge.blocked) {
          const midLat = (from.lat + to.lat) / 2;
          const midLon = (from.lon + to.lon) / 2;
          const closureIcon = L.divIcon({
            className: '',
            html: '<div class="rounded-full border border-white bg-red-600 px-1.5 py-0.5 text-[9px] font-black text-white shadow">X</div>',
            iconSize: [20, 20],
            iconAnchor: [10, 10],
          });
          L.marker([midLat, midLon], { icon: closureIcon })
            .bindPopup(`<strong>Road Closed:</strong> ${edge.name}`)
            .addTo(group);
        }
      });
    }

    // 4. Active order route polylines (+ safe fade/draw animation)
    if (layers.routes) {
      state.orders
        .filter((o) => o.status !== 'delivered')
        .forEach((order) => {
          const coords = order.path
            .map((nid) => nodeById[nid])
            .filter(Boolean)
            .map((n) => [n.lat, n.lon]);
          if (coords.length < 2) return;

          const prev = prevRoutesRef.current[order.id];
          const pathChanged =
            prev &&
            (prev.reroutes !== order.reroutes ||
              prev.pathKey !== order.path.join(','));

          if (pathChanged && fadeGroup && prev.coords.length >= 2) {
            const oldLine = L.polyline(prev.coords, {
              color: '#94a3b8',
              weight: 5,
              opacity: 0.8,
              className: 'route-old-fade',
            }).addTo(fadeGroup);
            const tid = setTimeout(() => {
              if (fadeLayerRef.current) {
                fadeLayerRef.current.removeLayer(oldLine);
              }
            }, 1250);
            fadeTimersRef.current.push(tid);
          }

          const isHighlighted = highlightedOrderId === order.id;
          const isRerouted = order.reroutes > 0;
          L.polyline(coords, {
            color: isHighlighted ? '#38bdf8' : isRerouted ? '#fbbf24' : '#2dd4bf',
            weight: isHighlighted ? 7 : 5,
            opacity: highlightedOrderId && !isHighlighted ? 0.35 : 0.96,
            className: pathChanged ? 'route-new-draw' : '',
          })
            .bindPopup(
              `<strong>Mission ${order.id.toUpperCase()}</strong> (${order.status})<br/>${order.quantity} ${order.item}<br/>ETA: ${order.eta_minutes} min<br/>${order.path.join(
                ' → '
              )}`
            )
            .addTo(group);

          prevRoutesRef.current[order.id] = {
            reroutes: order.reroutes,
            pathKey: order.path.join(','),
            coords,
          };
        });
    }

    // 5. Towns / junctions
    state.nodes.forEach((node) => {
      L.circleMarker([node.lat, node.lon], {
        radius: 4.5,
        color: '#38bdf8',
        weight: 1.5,
        fillColor: '#0b1220',
        fillOpacity: 1,
      })
        .bindTooltip(node.name, { direction: 'top', offset: [0, -4] })
        .addTo(group);
    });

    // 6. Suppliers & Warehouses (labelled 'S')
    if (layers.suppliers) {
      state.suppliers.forEach((sup) => {
        const node = nodeById[sup.node_id];
        if (!node) return;
        const stockText = Object.entries(sup.stock)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        const icon = L.divIcon({
          className: '',
          html: '<div class="rg-marker rg-marker-supplier" title="Warehouse / Supplier">S</div>',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([node.lat, node.lon], { icon })
          .bindPopup(
            `<strong>Warehouse / Supplier:</strong> ${sup.name}<br/>${stockText}`
          )
          .addTo(group);
      });
    }

    // 7. Camps (labelled 'C')
    if (layers.camps) {
      state.camps.forEach((camp) => {
        const node = nodeById[camp.node_id];
        if (!node) return;
        const icon = L.divIcon({
          className: '',
          html: '<div class="rg-marker rg-marker-camp" title="Relief Camp">C</div>',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([node.lat, node.lon], { icon })
          .bindPopup(
            `<strong>Relief Camp:</strong> ${camp.name}<br/>Population: ${camp.population}`
          )
          .addTo(group);
      });
    }

    // 8. Live Vehicles / Smoothly Interpolated Moving Trucks (labelled 'V')
    if (vehicleRafRef.current) {
      cancelAnimationFrame(vehicleRafRef.current);
      vehicleRafRef.current = 0;
    }

    if (layers.vehicles) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const animations = [];
      state.vehicles.forEach((veh, idx) => {
        const node = nodeById[veh.node_id];
        if (!node) return;
        const prof = VEHICLE_PROFILES[veh.id] || {};
        const offset = (idx - 1.5) * 0.0028;
        const targetLat = node.lat + offset;
        const targetLon = node.lon + offset;
        const prevPos = vehiclePosRef.current[veh.id] || [targetLat, targetLon];
        const isActive = veh.status !== 'idle';
        const icon = L.divIcon({
          className: '',
          html: `<div class="rg-marker rg-marker-vehicle ${
            isActive ? 'animate-pulse' : 'idle'
          }" title="${veh.name}">V</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        const marker = L.marker(prevPos, { icon })
          .bindPopup(
            `<strong>${veh.name}</strong> (${prof.callsign || veh.id})<br/>Driver: ${
              prof.driver || 'Fleet Driver'
            }<br/>Capacity: ${veh.capacity} · Fuel: ${
              prof.fuelPct || 85
            }%<br/>Location: ${node.name} (${veh.status})`
          )
          .addTo(group);

        const moved =
          Math.abs(prevPos[0] - targetLat) > 1e-5 ||
          Math.abs(prevPos[1] - targetLon) > 1e-5;
        if (moved && !reducedMotion && typeof marker.setLatLng === 'function') {
          animations.push({
            id: veh.id,
            marker,
            from: prevPos,
            to: [targetLat, targetLon],
          });
        } else {
          vehiclePosRef.current[veh.id] = [targetLat, targetLon];
        }
      });

      if (animations.length > 0 && typeof requestAnimationFrame !== 'undefined') {
        const startTs = performance.now();
        const duration = 900;
        const step = (now) => {
          const t = Math.min(1, (now - startTs) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          animations.forEach((anim) => {
            const lat = anim.from[0] + (anim.to[0] - anim.from[0]) * ease;
            const lon = anim.from[1] + (anim.to[1] - anim.from[1]) * ease;
            anim.marker.setLatLng([lat, lon]);
            vehiclePosRef.current[anim.id] = [lat, lon];
          });
          if (t < 1) {
            vehicleRafRef.current = requestAnimationFrame(step);
          }
        };
        vehicleRafRef.current = requestAnimationFrame(step);
      }
    }
  }, [state, layers, highlightedOrderId, incidents, nodeById]);

  const blockedRoads = state.edges.filter((e) => e.blocked);
  const activeHazards = state.hazards.filter((h) => h.active);

  return (
    <section
      id="map-section"
      aria-labelledby="map-heading"
      className="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-2xl shadow-black/40 backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <h2
          id="map-heading"
          className="text-sm font-extrabold tracking-wider text-slate-100 uppercase"
        >
          Kochi / Periyar Corridor GIS Map
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {highlightedOrderId && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-950/80 px-3 py-0.5 text-xs font-bold text-sky-200 hover:bg-sky-900"
            >
              <span>Inspecting {highlightedOrderId.toUpperCase()}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold ${
              blockedRoads.length > 0
                ? 'border-red-500/50 bg-red-950/80 text-red-200'
                : 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
            }`}
          >
            {blockedRoads.length > 0
              ? `${blockedRoads.length} corridor blocked`
              : 'All 14 roads open'}
          </span>
        </div>
      </div>

      {/* Map Canvas + Floating Layer Controls */}
      <div className="relative">
        <div
          className="pointer-events-none absolute top-3 left-13 z-[600] inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-slate-950/85 px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-emerald-200 backdrop-blur-md"
          aria-hidden="true"
        >
          <Radio className="h-3 w-3 text-emerald-400" />
          <span>LIVE TELEMETRY</span>
        </div>

        <div
          ref={containerRef}
          role="region"
          aria-label="Interactive regional emergency logistics map showing towns, suppliers, relief camps, hazard polygons, blocked roads, vehicles, and active delivery routes"
          className="eoc-map h-[380px] w-full overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-inner sm:h-[480px] xl:h-[560px]"
        />

        <aside
          aria-label="Map layer controls"
          className="mt-3 rounded-xl border border-slate-700/80 bg-slate-950/90 p-3 shadow-xl backdrop-blur-lg md:absolute md:top-3 md:right-3 md:z-[650] md:mt-0 md:w-48"
        >
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
            <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>Map Layers</span>
          </p>
          <div className="grid grid-cols-2 gap-1.5 md:grid-cols-1">
            {[
              ['hazards', 'Flood Hazards'],
              ['heatmap', 'Hazard Heatmap'],
              ['roads', 'Corridor Roads'],
              ['routes', 'Active Routes'],
              ['suppliers', 'Depots (S)'],
              ['camps', 'Relief Camps (C)'],
              ['vehicles', 'Live Trucks (V)'],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800/70"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggleLayer(key)}
                  className="h-4 w-4 cursor-pointer accent-sky-400"
                />
              </label>
            ))}
          </div>
        </aside>
      </div>

      {/* Map Legend */}
      <div
        aria-label="Map legend"
        className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-xs font-medium text-slate-300"
      >
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1 w-4 rounded bg-slate-400" aria-hidden="true" />
          Open road
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-0 w-4 border-t-2 border-dashed border-red-400"
            aria-hidden="true"
          />
          Blocked road (dashed red)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1 w-4 rounded bg-teal-400" aria-hidden="true" />
          Active route
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1 w-4 rounded bg-amber-400" aria-hidden="true" />
          Re-routed path
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="inline-block h-3.5 w-3.5 rounded-sm border-2 border-red-400 bg-red-500/35"
            aria-hidden="true"
          />
          Flood hazard
        </span>
      </div>

      {/* Text Alternative to Map */}
      <div
        aria-label="Text alternative to map"
        className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-300"
      >
        <h3 className="text-xs font-extrabold tracking-wider text-slate-200 uppercase">
          Map Text Summary
        </h3>
        <p className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          <span>
            <strong className="text-slate-100">Active hazards:</strong>{' '}
            {activeHazards.length === 0
              ? 'None'
              : activeHazards.map((h) => h.name).join(', ')}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span>
            <strong className="text-slate-100">Blocked roads:</strong>{' '}
            {blockedRoads.length === 0
              ? 'None — all 14 corridor roads open'
              : blockedRoads
                  .map(
                    (e) =>
                      `${e.name} (${nodeById[e.from_node]?.name || e.from_node} to ${nodeById[e.to_node]?.name || e.to_node})`
                  )
                  .join('; ')}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
          <span>
            <strong className="text-slate-100">Fleet positions:</strong>{' '}
            {state.vehicles
              .map(
                (v) =>
                  `${v.name} at ${nodeById[v.node_id]?.name || v.node_id} (${v.status})`
              )
              .join('; ')}
          </span>
        </p>
      </div>
    </section>
  );
}

export default memo(MapView);
