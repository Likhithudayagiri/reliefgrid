import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Gauge,
  GitFork,
  Navigation,
  Package,
  Play,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  StepForward,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import AnimatedCounter from './AnimatedCounter.jsx';
import { INCIDENT_PRESETS } from '../data/eocEnrichment.js';
import { parseNaturalLanguageMission } from '../utils/nlParser.js';

const ITEMS = [
  { value: 'medicine', label: 'Medicine' },
  { value: 'water', label: 'Water' },
  { value: 'food', label: 'Food' },
  { value: 'blankets', label: 'Blankets' },
];

export default function HeaderBar({
  camps,
  orders,
  vehicles,
  weather,
  busyAction,
  connectionMode,
  isOffline = false,
  incidents = [],
  onSubmitRequest,
  onTriggerFlood,
  onClearFlood,
  onScanWeather,
  onStepTick = () => {},
  onTriggerIncident = () => {},
  onRunGuidedDemo = () => {},
  onClearIncidents = () => {},
  onOpenCommandPalette = () => {},
  notifications = [],
  onDismissNotification = () => {},
  onMarkAllRead = () => {},
}) {
  const [campId, setCampId] = useState(camps[0]?.id || 'camp_aluva');
  const [item, setItem] = useState('medicine');
  const [quantity, setQuantity] = useState('200');
  const [urgency, setUrgency] = useState('4');
  const [validationError, setValidationError] = useState('');

  // Natural Language Mission input
  const [nlText, setNlText] = useState('');
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState('all');
  const notifContainerRef = useRef(null);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handlePointerDown = (e) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target)
      ) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  const parsedNl = useMemo(
    () => parseNaturalLanguageMission(nlText, camps),
    [nlText, camps]
  );

  const parsedCampName = useMemo(() => {
    if (!parsedNl) return '';
    return camps.find((c) => c.id === parsedNl.camp_id)?.name || parsedNl.camp_id;
  }, [parsedNl, camps]);

  const activeOrders = orders.filter((o) => o.status !== 'delivered').length;
  const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
  const totalReroutes = orders.reduce((acc, o) => acc + (o.reroutes || 0), 0);
  const idleVehicles = vehicles.filter((v) => v.status === 'idle').length;
  const totalVehicles = vehicles.length || 1;
  const fleetUtilPct = Math.round(
    ((totalVehicles - idleVehicles) / totalVehicles) * 100
  );
  const isFallback = connectionMode.toLowerCase().includes('polling');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filteredNotifs = notifications.filter((n) => {
    if (notifFilter === 'priority') return n.priority === 'critical';
    return true;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > 5000) {
      setValidationError(
        'Quantity must be a whole number between 1 and 5000.'
      );
      return;
    }
    setValidationError('');
    await onSubmitRequest({
      camp_id: campId || camps[0]?.id || 'camp_aluva',
      item,
      quantity: parsedQty,
      urgency: Number(urgency),
    });
  };

  const handleNlDispatch = async (e) => {
    e.preventDefault();
    if (!parsedNl) return;
    setCampId(parsedNl.camp_id);
    setItem(parsedNl.item);
    setQuantity(String(parsedNl.quantity));
    setUrgency(String(parsedNl.urgency));
    setValidationError('');
    await onSubmitRequest(parsedNl);
    setNlText('');
  };

  const kpis = [
    { label: 'Active orders', value: activeOrders, icon: Package, accent: 'text-sky-400' },
    { label: 'Delivered', value: deliveredOrders, icon: CheckCircle2, accent: 'text-emerald-400' },
    { label: 'Re-routes', value: totalReroutes, icon: GitFork, accent: 'text-amber-400' },
    { label: 'Vehicles idle', value: idleVehicles, icon: Navigation, accent: 'text-slate-300' },
  ];

  return (
    <header className="relative z-30 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-xl">
      {/* Top Status & Search / Notification Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 bg-slate-900/60 px-6 py-2.5 text-xs text-slate-300"
        role="status"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center rounded-md border border-amber-500/40 bg-amber-900/75 px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-100 uppercase">
            SIMULATED DATA
          </span>
          <span>
            Kochi / Periyar Corridor, Kerala — simulated depots &amp; telemetry,
            live Open-Meteo rainfall.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isOffline && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/60 bg-red-950/90 px-2.5 py-0.5 text-[11px] font-bold text-red-100">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>Offline</span>
            </span>
          )}

          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open global search and command palette"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <Search className="h-3 w-3 text-sky-400" aria-hidden="true" />
            <span>Search (Ctrl+K)</span>
          </button>

          {/* Notification Center */}
          <div ref={notifContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-expanded={notifOpen}
              aria-label={`Notification center (${unreadCount} unread)`}
              className="relative inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-bold text-slate-200 transition hover:border-slate-600 hover:text-white"
            >
              <Bell className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="region"
                aria-label="Notification center"
                className="absolute right-0 z-50 mt-2 w-80 rounded-2xl border border-slate-700 bg-slate-900/95 p-4 shadow-2xl shadow-black/70 backdrop-blur-xl sm:w-96"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <span className="text-xs font-extrabold text-white uppercase">
                    Notification Center
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setNotifFilter((f) => (f === 'all' ? 'priority' : 'all'))
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-300 hover:text-white"
                    >
                      {notifFilter === 'all' ? 'All' : 'Priority only'}
                    </button>
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[11px] font-semibold text-sky-400 hover:underline"
                    >
                      Mark read
                    </button>
                  </div>
                </div>
                <ul className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
                  {filteredNotifs.length === 0 ? (
                    <li className="py-4 text-center text-xs text-slate-400">
                      No notifications in queue.
                    </li>
                  ) : (
                    filteredNotifs.map((n) => (
                      <li
                        key={n.id}
                        className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                          n.read
                            ? 'border-slate-800/70 bg-slate-950/50 opacity-80'
                            : 'border-slate-700 bg-slate-950/90'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-white">{n.title}</p>
                          <p className="mt-0.5 text-slate-300">{n.message}</p>
                        </div>
                        <button
                          type="button"
                          aria-label="Dismiss notification"
                          onClick={() => onDismissNotification(n.id)}
                          className="rounded p-1 text-slate-400 hover:text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              isFallback
                ? 'border-amber-500/50 bg-amber-950/80 text-amber-200'
                : 'border-emerald-500/50 bg-emerald-950/80 text-emerald-200'
            }`}
          >
            <Radio className="h-3 w-3" aria-hidden="true" />
            <span>Stream: {connectionMode}</span>
          </span>
        </div>
      </div>

      {/* Main Command Header */}
      <div id="overview-kpis" className="space-y-3 px-6 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Autonomous Emergency Operations Center
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
              Monitor → Plan → Dispatch → Re-Plan resilient relief convoys
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busyAction}
              onClick={onRunGuidedDemo}
              className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/40 bg-teal-700/80 px-3.5 py-1.5 text-xs font-bold text-white shadow transition hover:bg-teal-600 disabled:opacity-55"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run 60s Demo</span>
            </button>
            {weather && (
              <span
                role="status"
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                  weather.heavy_rain
                    ? 'border-red-500/60 bg-red-950/90 text-red-100'
                    : 'border-sky-500/50 bg-sky-950/80 text-sky-100'
                }`}
              >
                <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Rain: {weather.precipitation_mm} mm
                  {weather.heavy_rain ? ' (Heavy rain alert)' : ' (Normal)'}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div
          className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-5"
          aria-label="Operational metrics"
        >
          {kpis.map(({ label, value, icon: Icon, accent }) => (
            <div
              key={label}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 shadow-lg shadow-black/30 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-slate-700"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {label}
                </span>
                <Icon className={`h-4 w-4 ${accent}`} aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-white">
                <AnimatedCounter value={value} />
              </p>
            </div>
          ))}

          <div className="col-span-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 shadow-lg shadow-black/30 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-slate-700 sm:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Fleet load ({fleetUtilPct}%)
              </span>
              <Gauge className="h-4 w-4 text-sky-400" aria-hidden="true" />
            </div>
            <div
              className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
              role="progressbar"
              aria-label="Fleet utilization percentage"
              aria-valuenow={fleetUtilPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-300"
                style={{ width: `${fleetUtilPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Natural Language Mission Input + Structured Dispatch Form */}
        <div className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4 shadow-xl shadow-black/30 backdrop-blur-md">
          <form
            onSubmit={handleNlDispatch}
            className="space-y-2"
            aria-label="Natural language mission creator"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Sparkles
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={nlText}
                  onChange={(e) => setNlText(e.target.value)}
                  placeholder='AI Mission Prompt: e.g. "Need 400 water bottles near Camp Alpha immediately"'
                  aria-label="Natural language mission prompt"
                  className="h-10 w-full rounded-xl border border-slate-700/90 bg-slate-950/90 pr-3 pl-10 text-xs font-medium text-white placeholder-slate-400 transition focus:border-sky-400 sm:text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={!parsedNl || busyAction}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-600 px-4 text-xs font-bold text-white shadow transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {parsedNl
                    ? `Create Mission (${parsedNl.quantity} ${parsedNl.item})`
                    : 'Parse & Dispatch'}
                </span>
              </button>
            </div>

            {parsedNl && (
              <p
                role="status"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-950/40 px-3 py-1.5 text-[11px] font-medium text-sky-200"
              >
                <strong className="text-sky-300">Structured Preview:</strong>
                <span>Camp: {parsedCampName}</span>
                <span>· Item: {parsedNl.item}</span>
                <span>· Qty: {parsedNl.quantity}</span>
                <span>· Urgency: {parsedNl.urgency}/5</span>
              </p>
            )}
          </form>

          <div className="flex flex-col justify-between gap-4 border-t border-slate-800/80 pt-4 xl:flex-row xl:items-end">
            <form
              className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
              onSubmit={handleSubmit}
              aria-label="Submit relief supply request"
              noValidate
            >
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="camp-select"
                  className="text-[11px] font-bold tracking-wider text-slate-300 uppercase"
                >
                  Relief camp
                </label>
                <select
                  id="camp-select"
                  value={campId}
                  onChange={(e) => setCampId(e.target.value)}
                  className="h-10 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-medium text-slate-100"
                >
                  {camps.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (pop. {c.population})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="item-select"
                  className="text-[11px] font-bold tracking-wider text-slate-300 uppercase"
                >
                  Supply item
                </label>
                <select
                  id="item-select"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  className="h-10 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-medium text-slate-100"
                >
                  {ITEMS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="qty-input"
                  className="text-[11px] font-bold tracking-wider text-slate-300 uppercase"
                >
                  Quantity (1–5000)
                </label>
                <input
                  id="qty-input"
                  type="number"
                  min="1"
                  max="5000"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  aria-invalid={validationError ? 'true' : 'false'}
                  className="h-10 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-medium text-slate-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="urgency-select"
                  className="text-[11px] font-bold tracking-wider text-slate-300 uppercase"
                >
                  Urgency
                </label>
                <select
                  id="urgency-select"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value)}
                  className="h-10 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-medium text-slate-100"
                >
                  <option value="1">1 — Routine</option>
                  <option value="2">2 — Moderate</option>
                  <option value="3">3 — Elevated</option>
                  <option value="4">4 — High</option>
                  <option value="5">5 — Critical</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={busyAction}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-400/40 bg-blue-600 px-4 text-xs font-bold text-white shadow-lg shadow-blue-950/50 transition hover:bg-blue-500 disabled:opacity-55"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dispatch relief</span>
              </button>
            </form>

            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Hazard and weather controls"
            >
              <button
                type="button"
                onClick={onTriggerFlood}
                disabled={busyAction}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-700 px-3.5 text-xs font-bold text-white transition hover:bg-red-600 disabled:opacity-55"
              >
                <Waves className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trigger flood</span>
              </button>
              <button
                type="button"
                onClick={onClearFlood}
                disabled={busyAction}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-700 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-55"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear flood</span>
              </button>
              <button
                type="button"
                onClick={onScanWeather}
                disabled={busyAction}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:opacity-55"
              >
                <CloudRain className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                <span>Scan weather</span>
              </button>
              <button
                type="button"
                onClick={onStepTick}
                disabled={busyAction}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-bold text-slate-100 transition hover:bg-slate-700 disabled:opacity-55"
              >
                <StepForward className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                <span>Step Tick</span>
              </button>
              <button
                type="button"
                aria-expanded={simulatorOpen}
                onClick={() => setSimulatorOpen((s) => !s)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-950/80 px-3 text-xs font-bold text-amber-200 transition hover:bg-slate-800"
              >
                <span>Simulator{incidents.length > 0 ? ` (${incidents.length})` : ''}</span>
                {simulatorOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Collapsible AI Incident Simulator Strip */}
          {simulatorOpen && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-3">
              <span className="mr-1 text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                Incident Simulator:
              </span>
              {INCIDENT_PRESETS.map((preset) => {
                const active = incidents.some((i) => i.id === preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busyAction}
                    aria-pressed={active}
                    onClick={() => onTriggerIncident(preset)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                      active
                        ? 'border-amber-400/60 bg-amber-950/80 text-amber-100'
                        : 'border-slate-700/80 bg-slate-950/80 text-slate-300 hover:border-amber-500/50 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {incidents.length > 0 && (
                <button
                  type="button"
                  onClick={onClearIncidents}
                  className="ml-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-slate-800"
                >
                  Clear ({incidents.length})
                </button>
              )}
            </div>
          )}
        </div>

        {validationError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-red-500/60 bg-red-950/90 px-4 py-3 text-sm font-semibold text-red-100 shadow-lg"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}
      </div>
    </header>
  );
}
