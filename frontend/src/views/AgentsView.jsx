import React from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AGENT_DEFINITIONS } from '../data/eocEnrichment.js';
import { formatTime } from '../utils/formatters.js';

export default function AgentsView({ worldState }) {
  const events = worldState?.events || [];

  const getEventsForAgent = (agentKey) =>
    events.filter((e) => e.agent === agentKey);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Multi-Agent Swarm Intelligence
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Autonomous agent telemetry, task hand-offs, confidence scores, and
            live reasoning timeline
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/70 px-3.5 py-1.5 text-xs font-bold text-emerald-200">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          6 / 6 Agents Online
        </span>
      </div>

      {/* Visual Agent Communication / Hand-off Pipeline */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl backdrop-blur-md">
        <p className="text-xs font-extrabold tracking-wider text-slate-400 uppercase">
          Autonomous Swarm Hand-off Pipeline
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {AGENT_DEFINITIONS.map((agent, idx) => (
            <React.Fragment key={agent.key}>
              <div className="flex items-center gap-2 rounded-xl border border-blue-500/30 bg-slate-950/80 px-3.5 py-2 text-xs font-bold text-slate-100">
                <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>{agent.title}</span>
              </div>
              {idx < AGENT_DEFINITIONS.length - 1 && (
                <ArrowRight
                  className="h-4 w-4 text-slate-500"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 6 Premium Agent Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {AGENT_DEFINITIONS.map((agent) => {
          const agentEvents = getEventsForAgent(agent.key);
          const latest =
            agentEvents.length > 0 ? agentEvents[agentEvents.length - 1] : null;
          const isActive = Boolean(latest);
          const progress = isActive ? 100 : 35;

          return (
            <article
              key={agent.key}
              className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 shadow-xl shadow-black/30 backdrop-blur-md transition hover:border-slate-700"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-950/80 text-sky-300">
                      <Cpu className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {agent.title}
                      </h3>
                      <p className="text-xs font-medium text-slate-400">
                        {agent.key}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200'
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    {isActive ? 'Executed' : 'Monitoring'}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  <strong className="text-slate-200">Current Task:</strong>{' '}
                  {agent.role}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase">
                      Events Logged
                    </span>
                    <span className="mt-0.5 block text-sm font-extrabold text-sky-300">
                      {agentEvents.length}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase">
                      Last Active
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-extrabold text-white">
                      {latest ? formatTime(latest.ts) : 'Standby'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                    <span className="block text-[10px] font-bold text-slate-400 uppercase">
                      Engine
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 truncate text-xs font-extrabold text-emerald-300">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {agent.executionMode}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span>
                      Thinking Status:{' '}
                      <strong className="text-slate-200">
                        {isActive ? 'Verified & Committed' : 'Standby Ready'}
                      </strong>
                    </span>
                    <span>{progress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-teal-400"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-800 border-l-2 border-l-sky-400 bg-slate-950/75 p-3 text-xs">
                <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Latest Decision ({latest ? latest.action : 'STANDBY'})
                </p>
                <p className="mt-1 leading-relaxed text-slate-300">
                  {latest
                    ? latest.reasoning
                    : 'Awaiting dispatch request, weather scan, or corridor hazard trigger.'}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Reasoning Timeline & Decision History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
        <h3 className="text-sm font-extrabold tracking-wider text-slate-100 uppercase">
          AI Reasoning Timeline &amp; Decision History ({events.length})
        </h3>
        <ol className="mt-4 space-y-2.5">
          {[...events]
            .reverse()
            .slice(0, 15)
            .map((ev) => (
              <li
                key={ev.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md border border-blue-500/40 bg-blue-950/80 px-2 py-0.5 font-bold text-blue-100">
                    {ev.agent}
                  </span>
                  <span className="font-bold text-sky-300">{ev.action}</span>
                  <span className="text-slate-300">{ev.reasoning}</span>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-slate-400">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {formatTime(ev.ts)}
                </span>
              </li>
            ))}
        </ol>
      </div>
    </div>
  );
}
