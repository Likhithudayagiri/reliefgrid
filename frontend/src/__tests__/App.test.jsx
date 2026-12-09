import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import HeaderBar from '../components/HeaderBar.jsx';
import AgentLog from '../components/AgentLog.jsx';
import App from '../App.jsx';
import MissionDetailsModal from '../components/MissionDetailsModal.jsx';
import ReplayView from '../views/ReplayView.jsx';
import ReportsView from '../views/ReportsView.jsx';
import { parseNaturalLanguageMission } from '../utils/nlParser.js';

vi.mock('leaflet', () => {
  const layerMock = {
    addTo: vi.fn().mockReturnThis(),
    clearLayers: vi.fn(),
    removeLayer: vi.fn(),
    bindPopup: vi.fn().mockReturnThis(),
    bindTooltip: vi.fn().mockReturnThis(),
  };
  return {
    default: {
      map: vi.fn(() => ({ remove: vi.fn() })),
      tileLayer: vi.fn(() => layerMock),
      layerGroup: vi.fn(() => layerMock),
      polygon: vi.fn(() => layerMock),
      polyline: vi.fn(() => layerMock),
      circleMarker: vi.fn(() => layerMock),
      circle: vi.fn(() => layerMock),
      marker: vi.fn(() => layerMock),
      divIcon: vi.fn(() => ({})),
    },
  };
});

describe('HeaderBar form validation', () => {
  it('shows accessible error alert when quantity is outside 1..5000', async () => {
    const onSubmit = vi.fn();
    render(
      <HeaderBar
        camps={[{ id: 'camp_aluva', name: 'Aluva Relief Camp', node_id: 'aluva', population: 480 }]}
        orders={[]}
        vehicles={[{ id: 'veh_1', name: 'Rescue Van Alpha', status: 'idle' }]}
        weather={null}
        busyAction={false}
        connectionMode="Live SSE"
        onSubmitRequest={onSubmit}
        onTriggerFlood={vi.fn()}
        onClearFlood={vi.fn()}
        onScanWeather={vi.fn()}
      />
    );

    const qtyInput = screen.getByLabelText(/quantity/i);
    fireEvent.change(qtyInput, { target: { value: '9000' } });
    fireEvent.click(screen.getByRole('button', { name: /dispatch relief/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Quantity must be a whole number between 1 and 5000.'
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('AgentLog aria-live region', () => {
  it('renders polite aria-live log with newest events first', () => {
    const events = [
      { id: 1, ts: '2026-12-09T06:00:00Z', agent: 'Orchestrator', action: 'WORLD_INITIALIZED', reasoning: 'First event' },
      { id: 2, ts: '2026-12-09T06:01:00Z', agent: 'RoutingAgent', action: 'ORDER_REROUTED', reasoning: 'Newest event' },
    ];
    render(<AgentLog events={events} />);

    const liveList = screen.getByRole('list', { name: /live agent activity log/i });
    expect(liveList).toHaveAttribute('aria-live', 'polite');

    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('ORDER_REROUTED');
    expect(items[1]).toHaveTextContent('WORLD_INITIALIZED');
  });
});

describe('App accessibility landmarks and initial load', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            version: 1,
            simulated: true,
            region: 'Kochi / Periyar Corridor, Kerala (Simulated)',
            nodes: [{ id: 'aluva', name: 'Aluva', lat: 10.1, lon: 76.35, kind: 'town' }],
            edges: [],
            suppliers: [],
            camps: [{ id: 'camp_aluva', name: 'Aluva Relief Camp', node_id: 'aluva', population: 480 }],
            vehicles: [{ id: 'veh_1', name: 'Rescue Van Alpha', node_id: 'aluva', capacity: 300, status: 'idle' }],
            hazards: [],
            orders: [],
            events: [
              { id: 1, ts: '2026-12-09T06:00:00Z', agent: 'Orchestrator', action: 'WORLD_INITIALIZED', reasoning: 'Ready.' },
            ],
            weather: null,
          }),
      })
    );
  });

  it('renders landmarks, simulated banner, and map text summary', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /workspace sections/i })).toBeInTheDocument();
    expect(screen.getByText(/SIMULATED DATA/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/text alternative to map/i)).toBeInTheDocument();
  });

  it('opens Ctrl+K command palette and parses natural language missions', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(
      screen.getByRole('dialog', { name: /global search and command palette/i })
    ).toBeInTheDocument();

    const parsed = parseNaturalLanguageMission(
      'Need 400 water bottles near Camp Alpha immediately.',
      [{ id: 'camp_aluva', name: 'Aluva Relief Camp' }]
    );
    expect(parsed).toEqual({
      camp_id: 'camp_aluva',
      item: 'water',
      quantity: 400,
      urgency: 5,
    });
  });

  it('navigates across lazy-loaded enterprise EOC views cleanly', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /ai agents/i }));
    expect(
      await screen.findByText(/Multi-Agent Swarm Intelligence/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /fleet ops/i }));
    expect(
      await screen.findByText(/Fleet Operations & Telemetry/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /analytics/i }));
    expect(
      await screen.findByText(/Executive Operations Analytics/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /reports/i }));
    expect(
      await screen.findByText(/Downloadable EOC Operational Reports/i)
    ).toBeInTheDocument();
  });

  it('supports MissionDetailsModal Escape close, ReplayView stepping, and ReportsView Markdown export', () => {
    const onClose = vi.fn();
    const mockWorld = {
      nodes: [
        { id: 'kochi', name: 'Kochi Port', lat: 9.96, lon: 76.26 },
        { id: 'aluva', name: 'Aluva', lat: 10.1, lon: 76.35 },
      ],
      edges: [],
      camps: [{ id: 'camp_aluva', name: 'Aluva Relief Camp', node_id: 'aluva', population: 480 }],
      suppliers: [{ id: 'sup_kochi', name: 'Kochi Port Warehouse', node_id: 'kochi', stock: { medicine: 200 } }],
      vehicles: [{ id: 'veh_1', name: 'Rescue Van Alpha', node_id: 'kochi', capacity: 300, status: 'en_route' }],
      hazards: [],
      orders: [
        {
          id: 'ord_001',
          camp_id: 'camp_aluva',
          supplier_id: 'sup_kochi',
          vehicle_id: 'veh_1',
          item: 'medicine',
          quantity: 200,
          urgency: 4,
          status: 'dispatched',
          path: ['kochi', 'aluva'],
          path_index: 0,
          distance_km: 18.6,
          eta_minutes: 40,
          reroutes: 0,
          explanation: 'Dispatched cleanly.',
        },
      ],
      events: [
        { id: 1, ts: '2026-12-09T06:00:00Z', agent: 'Orchestrator', action: 'WORLD_INITIALIZED', reasoning: 'Init' },
        { id: 2, ts: '2026-12-09T06:01:00Z', agent: 'DispatchAgent', action: 'ORDER_DISPATCHED', reasoning: 'Dispatched ord_001' },
      ],
    };

    render(
      <MissionDetailsModal
        order={mockWorld.orders[0]}
        worldState={mockWorld}
        onClose={onClose}
      />
    );
    expect(screen.getByText(/Mission ORD_001/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    render(<ReplayView worldState={mockWorld} />);
    expect(screen.getByText(/Playback Frame 2 of 2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /previous event frame/i }));
    expect(screen.getByText(/Playback Frame 1 of 2/i)).toBeInTheDocument();

    render(<ReportsView worldState={mockWorld} incidents={[]} />);
    expect(screen.getByRole('button', { name: /Markdown \(\.md\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download JSON/i })).toBeInTheDocument();
  });

  it('supports CommandPalette keyboard navigation and Run 60s Demo button', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('banner')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Run 60s Demo/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const searchInput = screen.getByLabelText(/global search input/i);
    fireEvent.change(searchInput, { target: { value: 'Weather' } });
    fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
    fireEvent.keyDown(searchInput, { key: 'ArrowUp' });
    fireEvent.keyDown(searchInput, { key: 'Enter' });

    expect(
      await screen.findByText(/Live Weather & Monsoon Radar Intelligence/i)
    ).toBeInTheDocument();
  });
});
