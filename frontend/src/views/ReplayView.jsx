import React, { useEffect, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Route,
} from 'lucide-react';

export default function ReplayView({ worldState }) {
  const events = worldState?.events || [];
  const orders = worldState?.orders || [];
  const [cursor, setCursor] = useState(Math.max(0, events.length - 1));
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1100);

  useEffect(() => {
    setCursor((prev) => {
      if (events.length === 0) return 0;
      return Math.min(prev, events.length - 1);
    });
  }, [events.length]);

  useEffect(() => {
    if (!playing || events.length === 0) return undefined;
    const timer = setInterval(() => {
      setCursor((prev) => {
        if (prev >= events.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => clearInterval(timer);
  }, [playing, events.length, speedMs]);

  const safeCursor = events.length ? Math.min(cursor, events.length - 1) : 0;
  const currentEvent = events[safeCursor];
  const visibleEvents = events.slice(0, safeCursor + 1).reverse();

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Incident &amp; Swarm Replay Mode
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Step through the chronological timeline of agent decisions, hazard
            injections, and re-routes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={safeCursor <= 0}
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.max(0, c - 1));
            }}
            aria-label="Previous event frame"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            disabled={events.length === 0}
            onClick={() => {
              if (safeCursor >= events.length - 1) setCursor(0);
              setPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-400/40 bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-blue-500 disabled:opacity-45"
          >
            {playing ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{playing ? 'Pause' : 'Play Replay'}</span>
          </button>

          <button
            type="button"
            disabled={safeCursor >= events.length - 1}
            onClick={() => {
              setPlaying(false);
              setCursor((c) => Math.min(events.length - 1, c + 1));
            }}
            aria-label="Next event frame"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-45"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setCursor(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setSpeedMs((s) => (s === 1100 ? 500 : 1100))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{speedMs === 500 ? '2x Speed' : '1x Speed'}</span>
          </button>
        </div>
      </div>

      {/* Timeline Scrubber */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
        <div className="flex items-center justify-between text-xs font-bold text-slate-300">
          <span>
            Playback Frame {events.length ? safeCursor + 1 : 0} of {events.length}
          </span>
          <span className="text-sky-300">
            {currentEvent
              ? `${currentEvent.agent} — ${currentEvent.action}`
              : 'No events'}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, events.length - 1)}
          value={safeCursor}
          onChange={(e) => {
            setPlaying(false);
            setCursor(Number(e.target.value));
          }}
          aria-label="Replay timeline scrubber"
          className="mt-3 w-full accent-sky-400"
        />

        {currentEvent && (
          <div className="mt-4 rounded-xl border border-slate-800 border-l-2 border-l-sky-400 bg-slate-950/80 p-4 text-xs">
            <p className="font-extrabold text-sky-300">
              {currentEvent.agent} · {currentEvent.action}
            </p>
            <p className="mt-1 text-sm text-slate-200">
              {currentEvent.reasoning}
            </p>
          </div>
        )}
      </div>

      {/* Route & Decision Playback Columns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-white uppercase">
            <Route className="h-4 w-4 text-teal-400" aria-hidden="true" />
            Mission Route Playback ({orders.length})
          </h3>
          {orders.length === 0 ? (
            <p className="mt-4 text-xs text-slate-400">
              Dispatch a mission in Command Center to inspect animated route
              playback steps.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {orders.map((order) => {
                const hops = Math.max(1, order.path.length - 1);
                const pct =
                  order.status === 'delivered'
                    ? 100
                    : Math.min(95, Math.round((order.path_index / hops) * 100));
                return (
                  <div
                    key={order.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 text-xs"
                  >
                    <div className="flex justify-between font-bold text-white">
                      <span>
                        {order.id.toUpperCase()} ({order.quantity} {order.item})
                      </span>
                      <span className="text-sky-300 uppercase">
                        {order.status} · {pct}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-2 text-slate-300">
                      {order.path.join(' → ')}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-white uppercase">
            <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Agent Decision Playback
          </h3>
          <ol className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
            {visibleEvents.map((ev) => (
              <li
                key={ev.id}
                className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 text-xs"
              >
                <span className="font-bold text-sky-300">
                  #{ev.id} {ev.agent} · {ev.action}
                </span>
                <p className="mt-1 text-slate-300">{ev.reasoning}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
