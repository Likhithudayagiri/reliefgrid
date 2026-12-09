import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { fetchWorldState, postAction, submitSupplyRequest } from './api.js';
import SidebarNav from './components/SidebarNav.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import OrdersPanel from './components/OrdersPanel.jsx';
import MapView from './components/MapView.jsx';
import AgentLog from './components/AgentLog.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import ToastStack from './components/ToastStack.jsx';
import MissionDetailsModal from './components/MissionDetailsModal.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

const AgentsView = lazy(() => import('./views/AgentsView.jsx'));
const FleetView = lazy(() => import('./views/FleetView.jsx'));
const SuppliersView = lazy(() => import('./views/SuppliersView.jsx'));
const AnalyticsView = lazy(() => import('./views/AnalyticsView.jsx'));
const WeatherView = lazy(() => import('./views/WeatherView.jsx'));
const ReplayView = lazy(() => import('./views/ReplayView.jsx'));
const ReportsView = lazy(() => import('./views/ReportsView.jsx'));

function ViewSkeleton() {
  return (
    <div className="space-y-4 p-6" role="status" aria-label="Loading view">
      <div className="h-8 w-64 animate-pulse rounded-xl bg-slate-800/80" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-900/80" />
      </div>
    </div>
  );
}

export default function App() {
  const [worldState, setWorldState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [connectionMode, setConnectionMode] = useState('Connecting...');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Enterprise EOC UI state
  const [activeView, setActiveView] = useState('command');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState(null);
  const [inspectedOrderId, setInspectedOrderId] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef(new Map());
  const demoTimerRef = useRef(0);

  const dismissToast = useCallback((id) => {
    const tid = toastTimersRef.current.get(id);
    if (tid) {
      clearTimeout(tid);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushAlert = useCallback(
    (title, message, tone = 'info', priority = 'normal') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setNotifications((prev) => [
        { id, title, message, priority, read: false },
        ...prev.slice(0, 24),
      ]);
      setToasts((prev) => [{ id, title, message, tone }, ...prev.slice(0, 3)]);
      const tid = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
      toastTimersRef.current.set(id, tid);
    },
    []
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      if (demoTimerRef.current) clearTimeout(demoTimerRef.current);
      timers.forEach((tid) => clearTimeout(tid));
      timers.clear();
    };
  }, []);

  const loadSnapshot = useCallback(async () => {
    try {
      const data = await fetchWorldState();
      setWorldState(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to reach ReliefGrid server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      loadSnapshot();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [loadSnapshot]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    loadSnapshot();

    if (typeof EventSource === 'undefined') {
      setConnectionMode('Polling');
      const timer = setInterval(loadSnapshot, 3000);
      return () => clearInterval(timer);
    }

    let es = null;
    let pollTimer = null;
    let reconnectTimer = null;
    let closed = false;

    const startPolling = () => {
      if (!pollTimer) {
        setConnectionMode('Polling fallback');
        pollTimer = setInterval(loadSnapshot, 3000);
      }
    };

    const stopPolling = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const connectSse = () => {
      if (closed) return;
      es = new EventSource('/api/stream');

      es.onopen = () => {
        stopPolling();
        setConnectionMode('Live SSE');
        setError('');
      };

      es.addEventListener('state', (evt) => {
        try {
          const snapshot = JSON.parse(evt.data);
          setWorldState(snapshot);
          setLoading(false);
          setError('');
        } catch {
          // Ignore malformed frame
        }
      });

      es.addEventListener('agent_event', (evt) => {
        try {
          const ev = JSON.parse(evt.data);
          setWorldState((prev) => {
            if (!prev) return prev;
            if (prev.events.some((existing) => existing.id === ev.id)) {
              return prev;
            }
            return { ...prev, events: [...prev.events, ev] };
          });
        } catch {
          // Ignore malformed frame
        }
      });

      es.onerror = () => {
        if (es) {
          es.close();
          es = null;
        }
        startPolling();
        if (!closed && !reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectSse();
          }, 4000);
        }
      };
    };

    connectSse();

    return () => {
      closed = true;
      stopPolling();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (es) es.close();
    };
  }, [loadSnapshot]);

  // Keep inspectedOrder live-synced from latest worldState
  const inspectedOrder = useMemo(() => {
    if (!inspectedOrderId || !worldState) return null;
    return worldState.orders.find((o) => o.id === inspectedOrderId) || null;
  }, [inspectedOrderId, worldState]);

  const handleSubmitRequest = useCallback(
    async (payload) => {
      setBusyAction(true);
      setError('');
      try {
        const res = await submitSupplyRequest(payload);
        await loadSnapshot();
        const count = res?.orders?.length ?? 1;
        pushAlert(
          'Mission Dispatched',
          `${count} convoy order(s) created for ${payload.quantity} ${payload.item}.`,
          'success',
          'normal'
        );
      } catch (err) {
        setError(err.message);
        pushAlert('Dispatch Error', err.message, 'danger', 'critical');
      } finally {
        setBusyAction(false);
      }
    },
    [loadSnapshot, pushAlert]
  );

  const handleTriggerFlood = useCallback(async () => {
    setBusyAction(true);
    setError('');
    try {
      await postAction('/api/scenario/flood');
      await loadSnapshot();
      pushAlert(
        'Flood Hazard Activated',
        'Periyar overflow active; RoutingAgent recalculating affected paths.',
        'danger',
        'critical'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }, [loadSnapshot, pushAlert]);

  const handleClearFlood = useCallback(async () => {
    setBusyAction(true);
    setError('');
    try {
      await postAction('/api/scenario/clear');
      setIncidents([]);
      await loadSnapshot();
      pushAlert(
        'Corridor Hazards Cleared',
        'All roads reopened and any stalled orders resumed.',
        'success',
        'normal'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }, [loadSnapshot, pushAlert]);

  const handleScanWeather = useCallback(async () => {
    setBusyAction(true);
    setError('');
    try {
      const res = await postAction('/api/weather/scan');
      await loadSnapshot();
      const mm = res?.weather?.precipitation_mm ?? 0;
      pushAlert(
        'Weather Scan Complete',
        `Open-Meteo precipitation: ${mm} mm.`,
        res?.weather?.heavy_rain ? 'danger' : 'info',
        res?.weather?.heavy_rain ? 'critical' : 'normal'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }, [loadSnapshot, pushAlert]);

  const handleStepTick = useCallback(async () => {
    setBusyAction(true);
    setError('');
    try {
      await postAction('/api/tick');
      await loadSnapshot();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }, [loadSnapshot]);

  const handleTriggerIncident = useCallback(
    async (preset) => {
      setIncidents((prev) => [
        { ...preset, ts: new Date().toISOString() },
        ...prev.filter((i) => i.id !== preset.id).slice(0, 7),
      ]);
      if (preset.triggersBackendFlood) {
        await handleTriggerFlood();
      } else if (preset.backendHazardKind) {
        setBusyAction(true);
        try {
          await postAction(`/api/scenario/hazard/${preset.backendHazardKind}`);
          await loadSnapshot();
          pushAlert(
            `${preset.label} Corridor Cut`,
            preset.summary,
            preset.severity === 'critical' ? 'danger' : 'info',
            preset.severity === 'critical' ? 'critical' : 'normal'
          );
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyAction(false);
        }
      } else if (preset.triggersBackendWeather) {
        await handleScanWeather();
      } else {
        pushAlert(
          `Simulated ${preset.label}`,
          preset.summary,
          preset.severity === 'critical' ? 'danger' : 'info',
          preset.severity === 'critical' ? 'critical' : 'normal'
        );
      }
    },
    [handleTriggerFlood, handleScanWeather, loadSnapshot, pushAlert]
  );

  const handleRunGuidedDemo = useCallback(async () => {
    setActiveView('command');
    setBusyAction(true);
    setError('');
    try {
      const res = await submitSupplyRequest({
        camp_id: 'camp_aluva',
        item: 'medicine',
        quantity: 200,
        urgency: 4,
      });
      await loadSnapshot();
      const firstId = res?.orders?.[0]?.id || null;
      if (firstId) setHighlightedOrderId(firstId);
      pushAlert(
        'Guided Demo Step 1/2',
        'Dispatched 200 medicine to Aluva via NH544. Triggering Periyar flood in 2s...',
        'info',
        'normal'
      );
      if (demoTimerRef.current) clearTimeout(demoTimerRef.current);
      demoTimerRef.current = setTimeout(() => {
        handleTriggerFlood();
      }, 2200);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }, [loadSnapshot, pushAlert, handleTriggerFlood]);

  const handleRecommendationAction = useCallback(
    (rec) => {
      if (rec.actionType === 'clear_flood') {
        handleClearFlood();
      } else if (rec.targetView) {
        setActiveView(rec.targetView);
      }
    },
    [handleClearFlood]
  );

  const handleLocateVehicle = useCallback(
    (veh, activeOrder) => {
      setActiveView('command');
      if (activeOrder) {
        setHighlightedOrderId(activeOrder.id);
      }
      pushAlert(
        `${veh.name} Located`,
        activeOrder
          ? `Highlighting ${activeOrder.id.toUpperCase()} on corridor map.`
          : `Currently stationed at node ${veh.node_id}.`,
        'info',
        'normal'
      );
    },
    [pushAlert]
  );

  if (loading && !worldState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050811] p-6">
        <main className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl backdrop-blur-xl">
          <Loader2
            className="h-8 w-8 animate-spin text-sky-400"
            aria-hidden="true"
          />
          <div>
            <p role="status" className="text-base font-bold text-white">
              Initializing Emergency Operations Center
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Loading Kochi / Periyar corridor telemetry and fleet state...
            </p>
          </div>
        </main>
      </div>
    );
  }

  const blockedCount = worldState
    ? worldState.edges.filter((e) => e.blocked).length
    : 0;

  return (
    <ErrorBoundary onReset={() => setActiveView('command')}>
      <div className="min-h-screen bg-[#050811] bg-[radial-gradient(ellipse_at_top_right,_rgba(30,58,138,0.22),_transparent_55%)] text-slate-100">
        <a href="#main-content" className="skip-link">
          Skip to main workspace
        </a>

        <div className="flex min-h-screen flex-col lg:flex-row">
          <SidebarNav
            activeView={activeView}
            onSelectView={(v) => {
              setActiveView(v);
              setInspectedOrderId(null);
            }}
            onOpenCommandPalette={() => setPaletteOpen(true)}
            ordersCount={worldState ? worldState.orders.length : 0}
            eventsCount={worldState ? worldState.events.length : 0}
            blockedCount={blockedCount}
            alertCount={notifications.filter((n) => !n.read).length}
            connectionMode={connectionMode}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            {worldState && (
              <HeaderBar
                camps={worldState.camps}
                orders={worldState.orders}
                vehicles={worldState.vehicles}
                weather={worldState.weather}
                busyAction={busyAction}
                connectionMode={connectionMode}
                isOffline={isOffline}
                incidents={incidents}
                onSubmitRequest={handleSubmitRequest}
                onTriggerFlood={handleTriggerFlood}
                onClearFlood={handleClearFlood}
                onScanWeather={handleScanWeather}
                onStepTick={handleStepTick}
                onTriggerIncident={handleTriggerIncident}
                onRunGuidedDemo={handleRunGuidedDemo}
                onClearIncidents={() => setIncidents([])}
                onOpenCommandPalette={() => setPaletteOpen(true)}
                notifications={notifications}
                onDismissNotification={(id) =>
                  setNotifications((prev) => prev.filter((n) => n.id !== id))
                }
                onMarkAllRead={() =>
                  setNotifications((prev) =>
                    prev.map((n) => ({ ...n, read: true }))
                  )
                }
              />
            )}

            {error && (
              <div className="px-6 pt-5">
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/60 bg-red-950/90 px-5 py-4 text-sm font-semibold text-red-100 shadow-xl"
                >
                  <span className="flex items-center gap-2.5">
                    <AlertCircle
                      className="h-5 w-5 shrink-0 text-red-300"
                      aria-hidden="true"
                    />
                    <span>{error}</span>
                  </span>
                  {!worldState && (
                    <button
                      type="button"
                      onClick={loadSnapshot}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow transition hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry connection</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {worldState && (
              <main id="main-content" className="flex-1">
                {activeView === 'command' && (
                  <div className="grid grid-cols-1 items-start gap-6 p-6 md:grid-cols-2 2xl:grid-cols-[minmax(320px,360px)_minmax(0,1fr)_minmax(320px,380px)]">
                    <OrdersPanel
                      orders={worldState.orders}
                      camps={worldState.camps}
                      vehicles={worldState.vehicles}
                      nodes={worldState.nodes}
                      highlightedOrderId={highlightedOrderId}
                      onHighlightOrder={setHighlightedOrderId}
                      onInspectOrder={setInspectedOrderId}
                    />
                    <div className="md:col-span-2 2xl:col-span-1">
                      <MapView
                        state={worldState}
                        highlightedOrderId={highlightedOrderId}
                        onClearHighlight={() => setHighlightedOrderId(null)}
                        incidents={incidents}
                      />
                    </div>
                    <AgentLog
                      events={worldState.events}
                      vehicles={worldState.vehicles}
                      nodes={worldState.nodes}
                      hazards={worldState.hazards}
                      weather={worldState.weather}
                      worldState={worldState}
                      incidents={incidents}
                      onRecommendationAction={handleRecommendationAction}
                    />
                  </div>
                )}

                {activeView !== 'command' && (
                  <ErrorBoundary onReset={() => setActiveView('command')}>
                    <Suspense fallback={<ViewSkeleton />}>
                      {activeView === 'agents' && (
                        <AgentsView worldState={worldState} />
                      )}
                      {activeView === 'fleet' && (
                        <FleetView
                          worldState={worldState}
                          onLocateVehicle={handleLocateVehicle}
                        />
                      )}
                      {activeView === 'suppliers' && (
                        <SuppliersView
                          worldState={worldState}
                          onJumpToDispatch={() => setActiveView('command')}
                        />
                      )}
                      {activeView === 'analytics' && (
                        <AnalyticsView
                          worldState={worldState}
                          incidents={incidents}
                        />
                      )}
                      {activeView === 'weather' && (
                        <WeatherView
                          worldState={worldState}
                          busyAction={busyAction}
                          onScanWeather={handleScanWeather}
                        />
                      )}
                      {activeView === 'replay' && (
                        <ReplayView worldState={worldState} />
                      )}
                      {activeView === 'reports' && (
                        <ReportsView
                          worldState={worldState}
                          incidents={incidents}
                        />
                      )}
                    </Suspense>
                  </ErrorBoundary>
                )}
              </main>
            )}
          </div>
        </div>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          worldState={worldState}
          onNavigateView={setActiveView}
          onSelectOrder={setHighlightedOrderId}
          onTriggerFlood={handleTriggerFlood}
          onClearFlood={handleClearFlood}
          onScanWeather={handleScanWeather}
          onTriggerIncident={handleTriggerIncident}
        />

        <MissionDetailsModal
          order={inspectedOrder}
          worldState={worldState}
          onClose={() => setInspectedOrderId(null)}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </ErrorBoundary>
  );
}
