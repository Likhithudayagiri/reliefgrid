import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Building2,
  Clock,
  GitFork,
  MapPin,
  Route,
  Sparkles,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { VEHICLE_PROFILES } from '../data/eocEnrichment.js';

export default function MissionDetailsModal({
  order,
  worldState,
  onClose,
}) {
  useEffect(() => {
    if (!order) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order || !worldState) return null;

  const camp = worldState.camps.find((c) => c.id === order.camp_id);
  const supplier = worldState.suppliers.find((s) => s.id === order.supplier_id);
  const vehicle = worldState.vehicles.find((v) => v.id === order.vehicle_id);
  const profile = VEHICLE_PROFILES[order.vehicle_id] || {};
  const nodeMap = Object.fromEntries(worldState.nodes.map((n) => [n.id, n.name]));

  const totalHops = Math.max(1, order.path.length - 1);
  const progressPct =
    order.status === 'delivered'
      ? 100
      : Math.min(95, Math.round((order.path_index / totalHops) * 100));

  const relatedEvents = worldState.events
    .filter(
      (ev) =>
        ev.reasoning.toLowerCase().includes(order.id.toLowerCase()) ||
        (vehicle && ev.reasoning.includes(vehicle.name))
    )
    .slice(-6)
    .reverse();

  const blockedCount = worldState.edges.filter((e) => e.blocked).length;
  const currentRisk =
    order.status === 'stalled'
      ? 'CRITICAL — All routes currently blocked'
      : blockedCount > 0
        ? 'ELEVATED — Active corridor hazard nearby'
        : 'LOW — Hazard-free corridor verified';

  const alternateRoutes =
    camp?.node_id === 'aluva'
      ? [
          'Kakkanad Hub → Perumbavoor → Aluva (31.6 km bypass)',
          'Edappally Junction → North Paravur → Aluva (31.1 km coastal link)',
        ]
      : ['Primary Dijkstra hazard-free corridor active'];

  return (
    <div
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Mission details for ${order.id.toUpperCase()}`}
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-950/80 px-2.5 py-0.5 text-[11px] font-bold text-sky-200 uppercase">
              Priority {order.urgency}/5 · {order.status}
            </span>
            <h2 className="mt-2 text-xl font-extrabold text-white">
              Mission {order.id.toUpperCase()} — {order.quantity} {order.item}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mission details"
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>Convoy Route Progress (Live)</span>
            <span>{progressPct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs font-medium text-sky-300">
            {order.path.map((nid) => nodeMap[nid] || nid).join(' → ')}
          </p>
        </div>

        {/* Structured Details Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-slate-400 uppercase">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" /> Target Camp
            </p>
            <p className="mt-1 text-sm font-bold text-white">
              {camp?.name || order.camp_id}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-slate-400">
              <Users className="h-3 w-3" /> Affected Population:{' '}
              {camp?.population ?? '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-slate-400 uppercase">
              <Building2 className="h-3.5 w-3.5 text-blue-400" /> Warehouse / Supplier
            </p>
            <p className="mt-1 text-sm font-bold text-white">
              {supplier?.name || order.supplier_id}
            </p>
            <p className="mt-0.5 text-slate-400">
              Supply: {order.quantity} {order.item}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-slate-400 uppercase">
              <Truck className="h-3.5 w-3.5 text-amber-400" /> Assigned Truck &amp; Driver
            </p>
            <p className="mt-1 text-sm font-bold text-white">
              {vehicle?.name || order.vehicle_id}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-slate-400">
              <User className="h-3 w-3" /> {profile.driver || 'Fleet Driver'} (
              {profile.callsign || order.vehicle_id})
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-slate-400 uppercase">
              <Clock className="h-3.5 w-3.5 text-sky-400" /> ETA &amp; Risk Assessment
            </p>
            <p className="mt-1 text-sm font-bold text-white">
              {order.status === 'delivered'
                ? 'Delivered'
                : `${order.eta_minutes} min (${order.distance_km} km)`}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-slate-300">
              <AlertTriangle className="h-3 w-3 text-amber-400" /> {currentRisk}
            </p>
          </div>
        </div>

        {/* AI Explanation */}
        {order.explanation && (
          <div className="mt-4 rounded-xl border border-slate-800 border-l-2 border-l-sky-400 bg-slate-950/70 p-3.5 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-sky-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> Gemini Decision Narrative
            </p>
            <p className="mt-1 leading-relaxed text-slate-200">
              {order.explanation}
            </p>
          </div>
        )}

        {/* Alternative Routes */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
          <p className="flex items-center gap-1.5 font-bold text-slate-300 uppercase">
            <GitFork className="h-3.5 w-3.5 text-teal-400" /> Alternative Corridor Options
          </p>
          <ul className="mt-2 space-y-1 text-slate-400">
            {alternateRoutes.map((r) => (
              <li key={r} className="flex items-center gap-1.5">
                <Route className="h-3 w-3 text-teal-400" /> {r}
              </li>
            ))}
          </ul>
        </div>

        {/* Decision History */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
          <p className="font-bold text-slate-300 uppercase">
            Decision History ({relatedEvents.length})
          </p>
          <ul className="mt-2 space-y-2">
            {relatedEvents.length === 0 ? (
              <li className="text-slate-400">
                Dispatched via Orchestrator → RoutingAgent pipeline.
              </li>
            ) : (
              relatedEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-lg border border-slate-800 bg-slate-900/70 p-2"
                >
                  <span className="font-bold text-sky-300">
                    {ev.agent} · {ev.action}
                  </span>
                  <p className="mt-0.5 text-slate-300">{ev.reasoning}</p>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
