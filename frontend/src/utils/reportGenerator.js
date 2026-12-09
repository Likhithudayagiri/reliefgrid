/**
 * Client-side downloadable report generators (JSON & Markdown) from live WorldState.
 */

import { SUPPLIER_PROFILES, VEHICLE_PROFILES } from '../data/eocEnrichment.js';

export function generateReportPayload(reportType, worldState, incidents = []) {
  const generatedAt = new Date().toISOString();
  const orders = worldState?.orders || [];
  const vehicles = worldState?.vehicles || [];
  const suppliers = worldState?.suppliers || [];
  const hazards = worldState?.hazards || [];
  const camps = worldState?.camps || [];

  switch (reportType) {
    case 'mission':
      return {
        title: 'ReliefGrid Mission Operations Report',
        generatedAt,
        region: worldState?.region,
        totalOrders: orders.length,
        delivered: orders.filter((o) => o.status === 'delivered').length,
        stalled: orders.filter((o) => o.status === 'stalled').length,
        orders,
      };
    case 'vehicle':
      return {
        title: 'ReliefGrid Fleet Telemetry Report',
        generatedAt,
        vehicles: vehicles.map((v) => ({
          ...v,
          ...(VEHICLE_PROFILES[v.id] || {}),
        })),
      };
    case 'supply':
      return {
        title: 'ReliefGrid Regional Supply & Depot Report',
        generatedAt,
        suppliers: suppliers.map((s) => ({
          ...s,
          ...(SUPPLIER_PROFILES[s.id] || {}),
        })),
      };
    case 'incident':
      return {
        title: 'ReliefGrid Hazard & Incident Report',
        generatedAt,
        activeHazards: hazards.filter((h) => h.active),
        blockedRoads: (worldState?.edges || []).filter((e) => e.blocked),
        simulatedIncidents: incidents,
      };
    case 'analytics':
    default: {
      const delivered = orders.filter((o) => o.status === 'delivered').length;
      const avgEta = orders.length
        ? Math.round(orders.reduce((a, o) => a + o.eta_minutes, 0) / orders.length)
        : 0;
      return {
        title: 'ReliefGrid Executive Analytics Report',
        generatedAt,
        missionSuccessRatePct: orders.length
          ? Math.round((delivered / orders.length) * 100)
          : 100,
        averageEtaMinutes: avgEta,
        totalReroutes: orders.reduce((a, o) => a + (o.reroutes || 0), 0),
        totalCampPopulationServed: camps.reduce((a, c) => a + c.population, 0),
        eventsLogged: (worldState?.events || []).length,
      };
    }
  }
}

export function downloadJsonReport(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function formatMarkdownReport(payload) {
  const lines = [
    `# ${payload.title}`,
    '',
    `- **Generated At:** ${payload.generatedAt}`,
    '',
    '## Summary Payload',
    '',
    '```json',
    JSON.stringify(payload, null, 2),
    '```',
  ];
  return lines.join('\n');
}

export function downloadMarkdownReport(filename, payload) {
  const blob = new Blob([formatMarkdownReport(payload)], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
