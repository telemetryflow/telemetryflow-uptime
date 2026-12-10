import { h, type VNode } from "vue";
import type { AlertSeverity } from "@/types";
import TfoSeverityChip from "@/platform/components/badges/TfoSeverityChip.vue";

/**
 * Single source of truth for alert/incident severity presentation.
 *
 * Previously the `critical/warning/info → hex` map (and the `error/warning/info`
 * accent ternary) was copy-pasted across incidents/events list sections, the
 * incident detail panel, and useIncidentsData. Import from here instead.
 */
export const SEVERITY_HEX: Record<AlertSeverity, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

/** Semantic accent name (matches TfoStatCard / TfoBadge variants). */
export type SeverityAccent = "error" | "warning" | "info";
const SEVERITY_ACCENT: Record<AlertSeverity, SeverityAccent> = {
  critical: "error",
  warning: "warning",
  info: "info",
};

/** Hex color for a severity (fallback = info blue). */
export function severityColor(severity: AlertSeverity | string | undefined): string {
  return SEVERITY_HEX[severity as AlertSeverity] ?? SEVERITY_HEX.info;
}

/** Semantic accent for a severity (fallback = info). */
export function severityAccent(severity: AlertSeverity | string | undefined): SeverityAccent {
  return SEVERITY_ACCENT[severity as AlertSeverity] ?? "info";
}

/**
 * Render helper for datatable/`h()` contexts — a severity dot + capitalized
 * label, backed by the shared `TfoSeverityChip` component. Use in a column
 * `render`: `render: (row) => severityCell(row.severity)`.
 */
export function severityCell(severity: AlertSeverity | string): VNode {
  return h(TfoSeverityChip, { severity: severity as AlertSeverity });
}
