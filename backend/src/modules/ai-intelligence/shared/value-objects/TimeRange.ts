/**
 * TimeRange Value Object
 * Represents a time range with from and to boundaries
 */
export interface TimeRange {
  from: Date;
  to: Date;
}

export function createTimeRange(fromMs: number, toMs: number): TimeRange {
  return { from: new Date(fromMs), to: new Date(toMs) };
}

export function lastHours(hours: number): TimeRange {
  const now = new Date();
  return { from: new Date(now.getTime() - hours * 3600 * 1000), to: now };
}
