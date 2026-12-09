/**
 * Shared UI formatting helpers to avoid duplication across EOC components.
 */

export function formatTime(isoTs) {
  try {
    return new Date(isoTs).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoTs;
  }
}
