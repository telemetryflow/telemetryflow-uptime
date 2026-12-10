/**
 * dashboard-io — export / import a Dashboard as JSON.
 *
 * Export serializes the full Dashboard config to a downloadable .json file.
 * Import parses + strictly validates the JSON shape before it is applied — on
 * any malformed input it returns an error and never partially applies.
 */
import type { Dashboard, WidgetType } from "@/types/dashboard";

const VALID_WIDGET_TYPES: ReadonlySet<string> = new Set<WidgetType>([
  "timeseries",
  "stat",
  "gauge",
  "bar",
  "pie",
  "heatmap",
  "table",
  "logs",
  "traces",
  "text",
]);

// Import payload bounds — guard against a crafted .json freezing the tab.
const MAX_WIDGETS = 100;
const MAX_QUERIES_PER_WIDGET = 20;

/** URL/file-safe slug from a title. */
export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "dashboard"
  );
}

/** Trigger a browser download of the dashboard as pretty-printed JSON. */
export function downloadDashboardJson(dashboard: Dashboard): void {
  const json = JSON.stringify(dashboard, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dashboard-${slugify(dashboard.title) || dashboard.id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface ParseResult {
  ok: boolean;
  /** Validated dashboard payload (without id/timestamps — the store mints those). */
  data?: Omit<Dashboard, "id" | "createdAt" | "updatedAt">;
  /** i18n key describing the validation failure. */
  errorKey?: string;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/**
 * Parse + validate a dashboard JSON string. Returns a normalized payload the
 * store can turn into a real Dashboard, or an error key. No fabrication: a
 * missing/invalid widgets array or unknown widget type fails the whole import.
 */
export function parseDashboardJson(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errorKey: "dashboards.io.errorInvalidJson" };
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, errorKey: "dashboards.io.errorNotObject" };
  }

  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.widgets)) {
    return { ok: false, errorKey: "dashboards.io.errorNoWidgets" };
  }

  // Bound the payload so a crafted import can't freeze the tab (unbounded v-for
  // + N chart panels). Reject rather than truncate — no partial apply.
  if (obj.widgets.length > MAX_WIDGETS) {
    return { ok: false, errorKey: "dashboards.io.errorTooManyWidgets" };
  }

  for (const w of obj.widgets as unknown[]) {
    if (!w || typeof w !== "object") {
      return { ok: false, errorKey: "dashboards.io.errorBadWidget" };
    }
    const widget = w as Record<string, unknown>;
    if (typeof widget.type !== "string" || !VALID_WIDGET_TYPES.has(widget.type)) {
      return { ok: false, errorKey: "dashboards.io.errorBadWidgetType" };
    }
    const pos = widget.position as Record<string, unknown> | undefined;
    if (
      !pos ||
      !isFiniteNumber(pos.x) ||
      !isFiniteNumber(pos.y) ||
      !isFiniteNumber(pos.w) ||
      !isFiniteNumber(pos.h)
    ) {
      return { ok: false, errorKey: "dashboards.io.errorBadPosition" };
    }
    if (!Array.isArray(widget.queries)) {
      return { ok: false, errorKey: "dashboards.io.errorBadWidget" };
    }
    if (widget.queries.length > MAX_QUERIES_PER_WIDGET) {
      return { ok: false, errorKey: "dashboards.io.errorTooManyQueries" };
    }
    if (!widget.options || typeof widget.options !== "object") {
      return { ok: false, errorKey: "dashboards.io.errorBadWidget" };
    }
  }

  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim()
      : "Imported Dashboard";

  const data: Omit<Dashboard, "id" | "createdAt" | "updatedAt"> = {
    title,
    description: typeof obj.description === "string" ? obj.description : undefined,
    tags: Array.isArray(obj.tags)
      ? (obj.tags as unknown[]).filter((t): t is string => typeof t === "string")
      : [],
    widgets: obj.widgets as Dashboard["widgets"],
    variables: Array.isArray(obj.variables)
      ? (obj.variables as Dashboard["variables"])
      : [],
    timeRange:
      obj.timeRange &&
      typeof obj.timeRange === "object" &&
      typeof (obj.timeRange as Record<string, unknown>).from === "string" &&
      typeof (obj.timeRange as Record<string, unknown>).to === "string"
        ? (obj.timeRange as Dashboard["timeRange"])
        : { from: "now-1h", to: "now" },
    refreshInterval:
      isFiniteNumber(obj.refreshInterval) ? obj.refreshInterval : 30000,
  };

  return { ok: true, data };
}
