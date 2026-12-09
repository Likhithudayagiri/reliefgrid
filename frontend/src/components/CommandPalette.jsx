import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  MapPin,
  Package,
  Search,
  Truck,
  User,
  Waves,
  X,
} from 'lucide-react';
import {
  AGENT_DEFINITIONS,
  INCIDENT_PRESETS,
  VEHICLE_PROFILES,
} from '../data/eocEnrichment.js';

export default function CommandPalette({
  open,
  onClose,
  worldState,
  onNavigateView,
  onSelectOrder,
  onTriggerFlood,
  onClearFlood,
  onScanWeather,
  onTriggerIncident = () => {},
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo(() => {
    const list = [
      {
        id: 'nav-command',
        category: 'View',
        label: 'Command Center & Map',
        sub: 'Live GIS operations dashboard',
        icon: MapPin,
        run: () => onNavigateView('command'),
      },
      {
        id: 'nav-agents',
        category: 'View',
        label: 'AI Agents Swarm',
        sub: '6 autonomous agent cards & reasoning pipeline',
        icon: Bot,
        run: () => onNavigateView('agents'),
      },
      {
        id: 'nav-fleet',
        category: 'View',
        label: 'Fleet Management',
        sub: 'Drivers, fuel, health & live speed',
        icon: Truck,
        run: () => onNavigateView('fleet'),
      },
      {
        id: 'nav-suppliers',
        category: 'View',
        label: 'Supplier & Warehouse Hub',
        sub: 'Inventory reserves, reliability & restock ETA',
        icon: Building2,
        run: () => onNavigateView('suppliers'),
      },
      {
        id: 'nav-analytics',
        category: 'View',
        label: 'Executive Analytics',
        sub: 'Mission success rate, trends & utilization charts',
        icon: Package,
        run: () => onNavigateView('analytics'),
      },
      {
        id: 'nav-weather',
        category: 'View',
        label: 'Live Weather & Radar',
        sub: 'Open-Meteo precipitation, wind & corridor warnings',
        icon: Waves,
        run: () => onNavigateView('weather'),
      },
      {
        id: 'nav-replay',
        category: 'View',
        label: 'Incident Replay Mode',
        sub: 'Timeline & animated route playback',
        icon: Bot,
        run: () => onNavigateView('replay'),
      },
      {
        id: 'nav-reports',
        category: 'View',
        label: 'Downloadable Reports',
        sub: 'Mission, Vehicle, Supply, Incident & Analytics reports',
        icon: Package,
        run: () => onNavigateView('reports'),
      },
      {
        id: 'act-flood',
        category: 'Action',
        label: 'Trigger Periyar Flood Scenario',
        sub: 'Block NH544 Periyar Bridge & test autonomous re-routing',
        icon: Waves,
        run: onTriggerFlood,
      },
      {
        id: 'act-clear',
        category: 'Action',
        label: 'Clear Active Flood Hazards',
        sub: 'Reopen corridor roads & resume stalled orders',
        icon: Waves,
        run: onClearFlood,
      },
      {
        id: 'act-weather',
        category: 'Action',
        label: 'Scan Live Open-Meteo Weather',
        sub: 'Fetch cached regional rainfall telemetry',
        icon: Waves,
        run: onScanWeather,
      },
    ];

    INCIDENT_PRESETS.forEach((preset) => {
      list.push({
        id: `sim-${preset.id}`,
        category: 'Simulator',
        label: `Simulate ${preset.label}`,
        sub: preset.summary,
        icon: AlertTriangle,
        run: () => onTriggerIncident(preset),
      });
    });

    if (worldState) {
      worldState.orders.forEach((o) => {
        list.push({
          id: `order-${o.id}`,
          category: 'Mission',
          label: `${o.id.toUpperCase()} — ${o.quantity} ${o.item}`,
          sub: `Status: ${o.status} · ETA ${o.eta_minutes}m · ${o.path.join(' → ')}`,
          icon: Package,
          run: () => {
            onNavigateView('command');
            onSelectOrder(o.id);
          },
        });
      });

      worldState.camps.forEach((c) => {
        list.push({
          id: `camp-${c.id}`,
          category: 'Camp',
          label: c.name,
          sub: `Population: ${c.population} · Node: ${c.node_id}`,
          icon: MapPin,
          run: () => onNavigateView('command'),
        });
      });

      worldState.vehicles.forEach((v) => {
        const prof = VEHICLE_PROFILES[v.id] || {};
        list.push({
          id: `veh-${v.id}`,
          category: 'Vehicle & Driver',
          label: `${v.name} (${prof.driver || 'Assigned Driver'})`,
          sub: `Cap ${v.capacity} · ${v.status} at ${v.node_id}`,
          icon: User,
          run: () => onNavigateView('fleet'),
        });
      });

      worldState.suppliers.forEach((s) => {
        list.push({
          id: `sup-${s.id}`,
          category: 'Warehouse / Supplier',
          label: s.name,
          sub: `Water ${s.stock.water} · Food ${s.stock.food} · Med ${s.stock.medicine}`,
          icon: Building2,
          run: () => onNavigateView('suppliers'),
        });
      });

      AGENT_DEFINITIONS.forEach((a) => {
        list.push({
          id: `agent-${a.key}`,
          category: 'AI Agent',
          label: `${a.title} (${a.key})`,
          sub: a.role,
          icon: Bot,
          run: () => onNavigateView('agents'),
        });
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 14);
    return list
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.sub.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [
    query,
    worldState,
    onNavigateView,
    onSelectOrder,
    onTriggerFlood,
    onClearFlood,
    onScanWeather,
    onTriggerIncident,
  ]);

  if (!open) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[2200] flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global search and command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900/95 shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
          <Search className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search missions, camps, vehicles, drivers, suppliers, agents, or actions..."
            aria-label="Global search input"
            className="w-full bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <ul className="max-h-96 overflow-y-auto p-2" role="listbox">
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-xs text-slate-400">
              No matching missions, entities, or commands found.
            </li>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                      selected
                        ? 'bg-blue-600/30 text-white ring-1 ring-sky-400/60'
                        : 'text-slate-200 hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className="h-4 w-4 shrink-0 text-sky-400"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {item.label}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {item.sub}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                      {item.category}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
