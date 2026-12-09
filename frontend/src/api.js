/**
 * Typed REST and SSE client helpers for ReliefGrid backend.
 */

export async function fetchWorldState() {
  const res = await fetch('/api/state');
  if (!res.ok) {
    throw new Error(`Failed to load world state (${res.status})`);
  }
  return res.json();
}

export async function submitSupplyRequest(payload) {
  const res = await fetch('/api/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data.detail === 'string'
        ? data.detail
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

export async function postAction(endpoint) {
  const res = await fetch(endpoint, { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data.detail === 'string'
        ? data.detail
        : `Action failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}
