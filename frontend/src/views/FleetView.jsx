import React, { useState } from 'react';
import {
  Activity,
  Fuel,
  Gauge,
  MapPin,
  Navigation,
  Route,
  Truck,
  User,
  Wrench,
} from 'lucide-react';
import { VEHICLE_PROFILES } from '../data/eocEnrichment.js';

export default function FleetView({
  worldState,
  onLocateVehicle = () => {},
}) {
  const [filter, setFilter] = useState('all');
  const vehicles = worldState?.vehicles || [];
  const orders = worldState?.orders || [];
  const nodeMap = Object.fromEntries(
    (worldState?.nodes || []).map((n) => [n.id, n.name])
  );

  const filtered = vehicles.filter((v) => {
    if (filter === 'idle') return v.status === 'idle';
    if (filter === 'en_route') return v.status !== 'idle';
    return true;
  });

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Fleet Operations &amp; Telemetry
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Live vehicle location, driver assignments, capacity, fuel, speed, and
            maintenance readiness
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter fleet vehicles">
          {[
            ['all', `All (${vehicles.length})`],
            ['idle', `Available (${vehicles.filter((v) => v.status === 'idle').length})`],
            ['en_route', `En Route (${vehicles.filter((v) => v.status !== 'idle').length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                filter === id
                  ? 'border-blue-400/50 bg-blue-600 text-white'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
          No vehicles match the selected availability filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((veh) => {
            const prof = VEHICLE_PROFILES[veh.id] || {};
            const activeOrder = orders.find(
              (o) => o.id === veh.current_order_id && o.status !== 'delivered'
            );
            const isEnRoute = veh.status !== 'idle';

            return (
              <article
                key={veh.id}
                className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 shadow-xl shadow-black/30 backdrop-blur-md transition hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                        isEnRoute
                          ? 'border-amber-500/50 bg-amber-950/70 text-amber-300'
                          : 'border-emerald-500/40 bg-emerald-950/70 text-emerald-300'
                      }`}
                    >
                      <Truck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {veh.name}
                      </h3>
                      <p className="text-xs font-semibold text-slate-400">
                        Callsign: {prof.callsign || veh.id.toUpperCase()} · Max Cap{' '}
                        {veh.capacity} units
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase ${
                      isEnRoute
                        ? 'border-amber-500/50 bg-amber-950/90 text-amber-200'
                        : 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                    }`}
                  >
                    {isEnRoute ? 'En Route' : 'Available'}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <User className="h-3 w-3 text-sky-400" /> Driver
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {prof.driver || 'Assigned Operator'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <MapPin className="h-3 w-3 text-emerald-400" /> Live Location
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {nodeMap[veh.node_id] || veh.node_id}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <Gauge className="h-3 w-3 text-amber-400" /> Speed / ETA
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {isEnRoute
                        ? `${prof.baseSpeedKmh || 48} km/h · ${activeOrder?.eta_minutes ?? 12}m`
                        : '0 km/h (Standby)'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <Fuel className="h-3 w-3 text-teal-400" /> Fuel Level
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {prof.fuelPct || 85}%
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <Activity className="h-3 w-3 text-emerald-400" /> Health
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {prof.health || 'Optimal'}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                      <Wrench className="h-3 w-3 text-slate-400" /> Maintenance
                    </span>
                    <p className="mt-1 font-bold text-white">
                      {prof.maintenanceStatus || 'Cleared'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-bold text-slate-400 uppercase">
                      <Route className="h-3.5 w-3.5 text-sky-400" /> Current Route
                    </span>
                    <p className="mt-1 truncate font-semibold text-sky-300">
                      {activeOrder
                        ? `${activeOrder.id.toUpperCase()}: ${activeOrder.path
                            .map((n) => nodeMap[n] || n)
                            .join(' → ')}`
                        : `Stationed at ${nodeMap[veh.node_id] || veh.node_id} — ready for dispatch`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLocateVehicle(veh, activeOrder)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-950/80 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-900"
                  >
                    <Navigation className="h-3 w-3" aria-hidden="true" />
                    <span>Locate on Map</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
