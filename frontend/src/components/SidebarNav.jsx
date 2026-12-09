import React from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  CloudRain,
  FileText,
  History,
  Map as MapIcon,
  Radio,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';

export default function SidebarNav({
  activeView = 'command',
  onSelectView = () => {},
  onOpenCommandPalette = () => {},
  ordersCount = 0,
  eventsCount = 0,
  blockedCount = 0,
  alertCount = 0,
  connectionMode = 'Live SSE',
}) {
  const isFallback = connectionMode.toLowerCase().includes('polling');

  const navItems = [
    {
      id: 'command',
      label: 'Command Center',
      icon: MapIcon,
      badge: blockedCount > 0 ? `${blockedCount} cut` : ordersCount || null,
    },
    {
      id: 'agents',
      label: 'AI Agents',
      icon: Bot,
      badge: '6',
    },
    {
      id: 'fleet',
      label: 'Fleet Ops',
      icon: Truck,
      badge: null,
    },
    {
      id: 'suppliers',
      label: 'Suppliers',
      icon: Building2,
      badge: null,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      badge: null,
    },
    {
      id: 'weather',
      label: 'Live Weather',
      icon: CloudRain,
      badge: null,
    },
    {
      id: 'replay',
      label: 'Replay Mode',
      icon: History,
      badge: eventsCount || null,
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: FileText,
      badge: alertCount > 0 ? `${alertCount}` : null,
    },
  ];

  return (
    <aside className="flex w-full flex-col justify-between border-b border-slate-800/80 bg-slate-950/85 px-4 py-4 backdrop-blur-xl lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0 lg:px-4 lg:py-5">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-start">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-gradient-to-br from-blue-600 to-teal-600 text-white shadow-lg shadow-blue-950/50"
              aria-hidden="true"
            >
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-white">
                ReliefGrid EOC
              </p>
              <p className="text-[11px] font-medium text-slate-400">
                National Disaster Logistics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-300 shadow-inner transition hover:border-slate-700 hover:text-white lg:w-full"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Quick Search</span>
            </span>
            <kbd className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-bold text-slate-400">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Workspace sections"
          className="flex flex-wrap gap-1.5 lg:flex-col"
        >
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectView(id)}
                className={`group flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'border-sky-400/40 bg-blue-600/20 text-white shadow-md shadow-blue-950/30'
                    : 'border-transparent text-slate-300 hover:border-slate-800 hover:bg-slate-900/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 transition ${
                      active
                        ? 'text-sky-400'
                        : 'text-slate-400 group-hover:text-sky-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {badge !== null && (
                  <span className="rounded-full border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Telemetry Footer */}
      <div className="mt-4 hidden space-y-3 rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 shadow-lg lg:block">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <Activity className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            Telemetry
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
              isFallback
                ? 'border-amber-500/50 bg-amber-950/80 text-amber-200'
                : 'border-emerald-500/50 bg-emerald-950/80 text-emerald-200'
            }`}
          >
            <Radio className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{connectionMode}</span>
          </span>
        </div>
        <div className="border-t border-slate-800 pt-2.5">
          <p className="text-xs font-bold text-slate-200">
            Kochi / Periyar Corridor
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Kerala · 9 Nodes · 14 Roads · 4 Depots
          </p>
        </div>
      </div>
    </aside>
  );
}
