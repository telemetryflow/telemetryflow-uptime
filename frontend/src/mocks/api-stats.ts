/**
 * API Stats Mock Data Generators (Uptime scope)
 *
 * Mock data for the Alerts /stats endpoint. Units match the real PostgreSQL
 * backend response:
 *   Alerts:   total, firing, acknowledged, resolved, silenced (counts from PG)
 *             bySeverity { critical, warning, info }
 */

import type { AlertStatsResponse } from "@/api/alerting";

// ─── Alert Stats ────────────────────────────────────────────────────────────────

/**
 * Mock alert stats matching backend AlertInstanceService.getStats().
 * Alerts are not time-range dependent — they represent current state.
 */
export function mockAlertStats(): AlertStatsResponse {
  return {
    total: 4,
    firing: 4,
    acknowledged: 0,
    resolved: 0,
    silenced: 0,
    bySeverity: { critical: 1, warning: 2, info: 1 },
  };
}

// ─── Unified export ─────────────────────────────────────────────────────────────

export const apiStatsMock = {
  getAlertStats: mockAlertStats,
};
