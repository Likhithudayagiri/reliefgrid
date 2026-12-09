import React from 'react';
import {
  Building2,
  Clock,
  HeartPulse,
  MapPin,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { SUPPLIER_PROFILES } from '../data/eocEnrichment.js';

export default function SuppliersView({
  worldState,
  onJumpToDispatch = () => {},
}) {
  const suppliers = worldState?.suppliers || [];
  const nodeMap = Object.fromEntries(
    (worldState?.nodes || []).map((n) => [n.id, n.name])
  );

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Regional Suppliers &amp; Warehouses
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Real-time depot stock levels, reliability scores, response latency, and
            restock predictions
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToDispatch}
          className="inline-flex items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-blue-500"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Relief Dispatch</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {suppliers.map((sup) => {
          const prof = SUPPLIER_PROFILES[sup.id] || {};
          const stockEntries = Object.entries(sup.stock || {});
          const totalUnits = stockEntries.reduce((a, [, v]) => a + v, 0);

          return (
            <article
              key={sup.id}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 shadow-xl shadow-black/30 backdrop-blur-md transition hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-950/80 text-blue-300">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-white">
                      {sup.name}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                      <MapPin className="h-3 w-3 text-sky-400" />
                      {nodeMap[sup.node_id] || sup.node_id} · {totalUnits} total
                      units
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-950/80 px-3 py-1 text-xs font-bold text-emerald-200">
                  <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
                  Health {prof.healthScore || 92}%
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                    <ShieldCheck className="h-3 w-3 text-emerald-400" /> Reliability
                  </span>
                  <p className="mt-1 font-extrabold text-white">
                    {prof.reliabilityScore || 95}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                    <Zap className="h-3 w-3 text-amber-400" /> Speed
                  </span>
                  <p className="mt-1 font-extrabold text-white">
                    {prof.deliverySpeed || 'Fast'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                    <Clock className="h-3 w-3 text-sky-400" /> Avg Response
                  </span>
                  <p className="mt-1 font-extrabold text-white">
                    {prof.avgResponseMin || 7} min
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                    <RefreshCw className="h-3 w-3 text-teal-400" /> Restock
                  </span>
                  <p className="mt-1 font-bold text-slate-200">
                    {prof.restockPrediction || 'Scheduled'}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  <Package className="h-3.5 w-3.5 text-sky-400" /> Available
                  Inventory
                </p>
                {stockEntries.map(([item, qty]) => {
                  const pct = Math.min(100, Math.round((qty / 1200) * 100));
                  return (
                    <div key={item} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-300 capitalize">
                          {item}
                        </span>
                        <span className="font-bold text-white">{qty} units</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-teal-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
