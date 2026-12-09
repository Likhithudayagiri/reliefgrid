import React, { memo, useMemo } from 'react';
import {
  AlertOctagon,
  Bot,
  CloudRain,
  Lightbulb,
  Terminal,
  Truck,
} from 'lucide-react';
import { buildRecommendations } from '../data/eocEnrichment.js';
import { formatTime } from '../utils/formatters.js';

function AgentLog({
  events = [],
  vehicles = [],
  nodes = [],
  hazards = [],
  weather = null,
  worldState = null,
  incidents = [],
  onRecommendationAction = () => {},
}) {
  const newestFirst = useMemo(() => [...events].reverse(), [events]);
  const nodeMap = useMemo(
    () => Object.fromEntries(nodes.map((n) => [n.id, n.name])),
    [nodes]
  );
  const activeHazardsCount = hazards.filter((h) => h.active).length;

  const recommendations = useMemo(
    () => buildRecommendations(worldState, incidents),
    [worldState, incidents]
  );

  return (
    <section
      id="log-section"
      aria-labelledby="log-heading"
      className="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-2xl shadow-black/40 backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <h2
          id="log-heading"
          className="text-sm font-extrabold tracking-wider text-slate-100 uppercase"
        >
          AI Intel &amp; Swarm Log
        </h2>
        <span className="rounded-full border border-slate-700 bg-slate-950/80 px-2.5 py-0.5 text-xs font-bold text-slate-300">
          {events.length} events
        </span>
      </div>

      {/* AI Recommendation Engine */}
      {recommendations.length > 0 && (
        <div
          aria-label="AI Recommendation Engine"
          className="space-y-2 rounded-xl border border-sky-500/30 bg-slate-950/75 p-3.5"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-sky-300 uppercase">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            AI Recommendation Engine
          </p>
          {recommendations.slice(0, 2).map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs transition hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-white">{rec.title}</p>
                <span className="shrink-0 rounded bg-sky-950 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                  {rec.confidence}%
                </span>
              </div>
              <p className="mt-1 leading-relaxed text-slate-300">
                {rec.explanation}
              </p>
              <button
                type="button"
                onClick={() => onRecommendationAction(rec)}
                className="mt-2 rounded-lg border border-sky-500/40 bg-sky-950/80 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-900"
              >
                {rec.actionLabel}
              </button>
            </div>
          ))}
        </div>
      )}

      {(weather || activeHazardsCount > 0 || vehicles.length > 0) && (
        <div
          className="grid grid-cols-2 gap-3"
          aria-label="Weather and hazard summary"
        >
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              <CloudRain className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Rainfall
            </span>
            <p className="mt-1 text-sm font-extrabold text-white">
              {weather ? `${weather.precipitation_mm} mm` : 'Not scanned'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              <AlertOctagon
                className={`h-3.5 w-3.5 ${
                  activeHazardsCount > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
                aria-hidden="true"
              />
              Hazards
            </span>
            <p className="mt-1 text-sm font-extrabold text-white">
              {activeHazardsCount > 0
                ? `${activeHazardsCount} Active Alert`
                : '0 (Clear)'}
            </p>
          </div>
        </div>
      )}

      {vehicles.length > 0 && (
        <div className="flex flex-col gap-2" aria-label="Fleet status summary">
          {vehicles.map((veh) => (
            <div
              key={veh.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
            >
              <span className="flex items-center gap-2 truncate">
                <Truck className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="font-bold text-slate-200">{veh.name}</span>
                <span className="truncate text-slate-400">
                  · {nodeMap[veh.node_id] || veh.node_id}
                </span>
              </span>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${
                  veh.status === 'idle'
                    ? 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200'
                    : 'border-amber-500/50 bg-amber-950/80 text-amber-200'
                }`}
              >
                {veh.status === 'idle' ? 'Idle' : 'En route'}
              </span>
            </div>
          ))}
        </div>
      )}

      {newestFirst.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-950/40 px-5 py-10 text-center">
          <Terminal className="mb-2 h-5 w-5 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-200">
            No agent events recorded yet
          </p>
        </div>
      ) : (
        <ol
          aria-live="polite"
          aria-label="Live agent activity log"
          className="flex max-h-[50vh] flex-col gap-2.5 overflow-y-auto pr-1"
        >
          {newestFirst.map((ev) => (
            <li
              key={ev.id}
              className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 shadow-sm transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-blue-500/40 bg-blue-950/90 px-2 py-0.5 text-[11px] font-extrabold text-blue-100">
                    <Bot className="h-3 w-3 text-blue-300" aria-hidden="true" />
                    {ev.agent}
                  </span>
                  <span className="text-xs font-bold text-sky-300">
                    {ev.action}
                  </span>
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  {formatTime(ev.ts)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {ev.reasoning}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default memo(AgentLog);
