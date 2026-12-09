import React, { memo, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  GitFork,
  Inbox,
  MapPin,
  Route,
  Sparkles,
  Truck,
} from 'lucide-react';

const STATUS_META = {
  dispatched: {
    label: 'Dispatched',
    icon: Clock,
    badgeClass: 'border-blue-500/50 bg-blue-950/90 text-blue-100',
  },
  loaded: {
    label: 'Loaded',
    icon: Truck,
    badgeClass: 'border-amber-500/50 bg-amber-950/90 text-amber-100',
  },
  stalled: {
    label: 'Stalled',
    icon: AlertTriangle,
    badgeClass: 'border-red-500/60 bg-red-950/90 text-red-100',
  },
  delivered: {
    label: 'Delivered',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-500/50 bg-emerald-950/90 text-emerald-100',
  },
};

function OrdersPanel({
  orders,
  camps,
  vehicles,
  nodes,
  highlightedOrderId = null,
  onHighlightOrder = () => {},
  onInspectOrder = () => {},
}) {
  const [filter, setFilter] = useState('all');

  const campMap = useMemo(
    () => Object.fromEntries(camps.map((c) => [c.id, c.name])),
    [camps]
  );
  const vehicleMap = useMemo(
    () => Object.fromEntries(vehicles.map((v) => [v.id, v.name])),
    [vehicles]
  );
  const nodeMap = useMemo(
    () => Object.fromEntries(nodes.map((n) => [n.id, n.name])),
    [nodes]
  );

  const counts = useMemo(
    () => ({
      all: orders.length,
      active: orders.filter(
        (o) => o.status === 'dispatched' || o.status === 'loaded'
      ).length,
      stalled: orders.filter((o) => o.status === 'stalled').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
    }),
    [orders]
  );

  const filtered = useMemo(() => {
    return [...orders].reverse().filter((order) => {
      if (filter === 'active') {
        return order.status === 'dispatched' || order.status === 'loaded';
      }
      if (filter === 'stalled') return order.status === 'stalled';
      if (filter === 'delivered') return order.status === 'delivered';
      return true;
    });
  }, [orders, filter]);

  const filters = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'active', label: `Active (${counts.active})` },
    { id: 'stalled', label: `Stalled (${counts.stalled})` },
    { id: 'delivered', label: `Delivered (${counts.delivered})` },
  ];

  return (
    <section
      id="orders-section"
      aria-labelledby="orders-heading"
      className="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-2xl shadow-black/40 backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <h2
          id="orders-heading"
          className="text-sm font-extrabold tracking-wider text-slate-100 uppercase"
        >
          Dispatch Queue
        </h2>
        <span className="rounded-full border border-slate-700 bg-slate-950/80 px-2.5 py-0.5 text-xs font-bold text-slate-300">
          {orders.length} total
        </span>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter dispatch orders"
      >
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(f.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-blue-400/50 bg-blue-600 text-white shadow-md shadow-blue-950/40'
                  : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 px-5 py-10 text-center">
          <div
            className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400"
            aria-hidden="true"
          >
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-200">
            {orders.length === 0
              ? 'No active dispatch orders'
              : 'No orders match this filter'}
          </p>
          <p className="mt-1 max-w-xs text-xs text-slate-400">
            {orders.length === 0
              ? 'Submit a relief supply request or AI mission prompt above to route the fleet.'
              : 'Select another status tab above to view queued or completed deliveries.'}
          </p>
        </div>
      ) : (
        <ul className="flex max-h-[64vh] flex-col gap-3 overflow-y-auto pr-1">
          {filtered.map((order) => {
            const meta = STATUS_META[order.status] || STATUS_META.dispatched;
            const StatusIcon = meta.icon;
            const isHighlighted = highlightedOrderId === order.id;

            return (
              <li
                key={order.id}
                className={`rounded-2xl border p-4 shadow-md transition duration-150 ${
                  isHighlighted
                    ? 'border-sky-400 bg-slate-900 ring-1 ring-sky-400/50'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      {order.id.toUpperCase()} · {order.quantity} {order.item}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Urgency {order.urgency}/5
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold tracking-wide uppercase ${meta.badgeClass}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{meta.label}</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-200">Camp:</strong>{' '}
                      {campMap[order.camp_id] || order.camp_id}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-200">Unit:</strong>{' '}
                      {vehicleMap[order.vehicle_id] || order.vehicle_id}
                    </span>
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                    <span>
                      <strong className="text-slate-200">ETA:</strong>{' '}
                      {order.status === 'delivered'
                        ? 'Arrived'
                        : `${order.eta_minutes} min (${order.distance_km} km)`}
                    </span>
                    {order.reroutes > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/50 bg-orange-950/90 px-2 py-0.5 text-[11px] font-bold text-orange-200">
                        <GitFork className="h-3 w-3" aria-hidden="true" />
                        {order.reroutes} re-route{order.reroutes > 1 ? 's' : ''}
                      </span>
                    )}
                  </p>
                </div>

                <div className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/70 px-3 py-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    <Route className="h-3 w-3 text-teal-400" aria-hidden="true" />
                    <span>Safe Route</span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-sky-300">
                    {order.path.map((nid) => nodeMap[nid] || nid).join(' → ')}
                  </p>
                </div>

                {order.explanation && (
                  <div className="mt-3 rounded-xl border border-slate-800 border-l-2 border-l-sky-400 bg-slate-900/50 px-3 py-2 text-xs text-slate-200">
                    <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      AI Decision Narrative
                    </span>
                    <p className="leading-relaxed text-slate-300">
                      {order.explanation}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onHighlightOrder(isHighlighted ? null : order.id)}
                    className={`flex-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      isHighlighted
                        ? 'border-sky-400 bg-sky-600 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    {isHighlighted ? 'Highlighted on Map' : 'Highlight Route'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectOrder(order.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-800"
                  >
                    <Eye className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    <span>Details</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default memo(OrdersPanel);
