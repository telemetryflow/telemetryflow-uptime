/**
 * useAlertAnnotations — builds ECharts markLine / markPoint fragments and a
 * comprehensive HTML tooltip from Alert instances so charts can overlay alerts
 * with the SAME metadata that ships to notification webhooks (priority, caption,
 * tags, impacted resources, policy, query, snapshot).
 *
 * Pure functions (no Vue reactivity needed) so they can be unit-tested and
 * reused by both TfoChart.vue and TimeSeriesChart.vue.
 */
import type { EChartsOption } from "echarts";
import type { Alert, AlertPriority, AlertSeverity } from "@/types";

const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

const PRIORITY_WEIGHT: Record<AlertPriority, number> = {
  P1: 5,
  P2: 4,
  P3: 3,
  P4: 2,
  P5: 1,
};

export function severityColor(severity: AlertSeverity): string {
  return SEVERITY_COLORS[severity] || SEVERITY_COLORS.info;
}

/**
 * Dominant color for an alert: prefer severity color (so the chart line/marker
 * matches the alert's triage color).
 */
function alertColor(alert: Alert): string {
  return severityColor(alert.severity);
}

/**
 * Build a vertical markLine at each alert's startsAt (optionally spanning to
 * endsAt). Returns null when there are no alerts so callers can skip injection.
 *
 * Each data point carries the alert via closure in the label formatter so the
 * axis tooltip can render comprehensive context when the user hovers near it.
 */
export function buildAlertMarkLine(alerts: Alert[]): unknown | null {
  if (!alerts || alerts.length === 0) return null;

  const dominant = alerts.reduce<Alert>((acc, a) => {
    const wA = a.priority ? PRIORITY_WEIGHT[a.priority] || 0 : 0;
    const wAcc = acc.priority ? PRIORITY_WEIGHT[acc.priority] || 0 : 0;
    if (wA === wAcc) {
      // tie-break on severity critical > warning > info
      const order = ["critical", "warning", "info"];
      return order.indexOf(a.severity) < order.indexOf(acc.severity) ? a : acc;
    }
    return wA > wAcc ? a : acc;
  }, alerts[0]);

  const data = alerts.map((alert) => {
    const line: any[] = [{ xAxis: alert.startsAt }, { yAxis: "max" }];
    // Attach alert to the first endpoint for the label formatter.
    (line[0] as any).__alert = alert;
    if (alert.endsAt) {
      // Spanning markArea-style: keep vertical line but record end for label.
      (line[0] as any).__endsAt = alert.endsAt;
    }
    return line;
  });

  return {
    symbol: ["none", "none"],
    lineStyle: {
      color: alertColor(dominant),
      type: "dashed",
      width: 1.5,
    },
    label: {
      show: false,
      // Formatter receives the params; we read the attached alert for context.
      formatter: (params: any) => {
        const alert = params?.data?.[0]?.__alert as Alert | undefined;
        return alert ? alert.ruleName : "";
      },
    },
    data,
    silent: false,
    animation: false,
  };
}

/**
 * Build a markPoint per alert positioned at its startsAt (on the max y so the
 * marker floats above the series). Returns null when there are no alerts.
 */
export function buildAlertMarkPoints(alerts: Alert[]): unknown | null {
  if (!alerts || alerts.length === 0) return null;
  return {
    symbol: "pin",
    symbolSize: 38,
    data: alerts.map((alert) => ({
      name: alert.ruleName,
      xAxis: alert.startsAt,
      yAxis: "max",
      __alert: alert,
      itemStyle: { color: alertColor(alert) },
      label: {
        show: true,
        formatter: () => (alert.priority ? alert.priority : alert.severity.slice(0, 3).toUpperCase()),
        color: "#fff",
        fontSize: 10,
        fontWeight: 700,
      },
    })),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Build the comprehensive HTML tooltip section for a single alert. Mirrors the
 * AlertsListSection detail drawer: severity/priority badges, caption, tags,
 * impacted resources, policy, query, snapshot link.
 */
export function buildAlertTooltipHtml(alert: Alert): string {
  const color = alertColor(alert);
  const rows: string[] = [];

  // Header: rule name with severity color bar
  rows.push(
    `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">` +
      `<span style="display:inline-block;width:4px;height:14px;border-radius:2px;background:${color};flex-shrink:0"></span>` +
      `<strong style="font-size:12px">${escapeHtml(alert.ruleName)}</strong>` +
      `</div>`,
  );

  // Severity + priority badges
  const badges = [`<span style="color:${color};font-weight:700;font-size:10px;text-transform:uppercase">${escapeHtml(alert.severity)}</span>`];
  if (alert.priority) {
    badges.push(
      `<span style="padding:1px 6px;border-radius:8px;background:${color}22;color:${color};font-size:10px;font-weight:700">${escapeHtml(alert.priority)}</span>`,
    );
  }
  rows.push(`<div style="display:flex;gap:6px;align-items:center;margin-bottom:4px">${badges.join("")}</div>`);

  // Status + value
  rows.push(
    `<div style="font-size:11px;opacity:0.85;margin-bottom:4px">` +
      `<span style="text-transform:capitalize">${escapeHtml(alert.status)}</span> · ${alert.value}` +
      `</div>`,
  );

  if (alert.caption) {
    rows.push(`<div style="font-size:11px;font-style:italic;opacity:0.8;margin-bottom:4px">${escapeHtml(alert.caption)}</div>`);
  }

  // Tags
  if (alert.tags?.length) {
    const chips = alert.tags
      .map(
        (t) =>
          `<span style="display:inline-block;padding:1px 6px;margin:1px;border:1px solid #cbd5e1;border-radius:8px;font-size:10px"><b>${escapeHtml(t.key)}</b>=${escapeHtml(t.value)}</span>`,
      )
      .join("");
    rows.push(`<div style="margin-bottom:4px">${chips}</div>`);
  }

  // Impacted resources
  if (alert.impactedResources?.length) {
    rows.push(
      `<div style="font-size:11px;margin-bottom:4px"><b>Impacted:</b> ${alert.impactedResources.map(escapeHtml).join(", ")}</div>`,
    );
  }

  // Policy
  if (alert.policy?.name) {
    const policyParts = [escapeHtml(alert.policy.name)];
    if (alert.policy.runbookUrl) policyParts.push(`<a href="${escapeHtml(alert.policy.runbookUrl)}" style="color:#3b82f6;font-size:10px">runbook</a>`);
    rows.push(`<div style="font-size:11px;margin-bottom:4px"><b>Policy:</b> ${policyParts.join(" · ")}</div>`);
  }

  // Query
  if (alert.query) {
    rows.push(
      `<div style="font-size:10px;font-family:monospace;background:rgba(148,163,184,0.15);padding:2px 4px;border-radius:3px;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(alert.query)}</div>`,
    );
  }

  // Snapshot link
  if (alert.snapshotUrl) {
    rows.push(
      `<a href="${escapeHtml(alert.snapshotUrl)}" target="_blank" rel="noopener" style="font-size:10px;color:#3b82f6">📸 Snapshot</a>`,
    );
  }

  return `<div style="min-width:160px;max-width:280px">${rows.join("")}</div>`;
}

/** Options for {@link buildAlertTrendOption}. All labels are passed in already
 *  translated (the builder stays pure / i18n-free so any module can reuse it). */
export interface AlertTrendOptions {
  /** Value unit suffix (e.g. "%", "ms"); appended to y-axis + threshold label. */
  unit?: string;
  /** Line/area accent color. Defaults to the alert's severity color. */
  accentColor?: string;
  /** i18n label for the value series + y-axis name. */
  valueLabel?: string;
  /** i18n label for the dashed threshold reference line. */
  thresholdLabel?: string;
  /** Number of synthetic points to draw. Default 24. */
  points?: number;
  /** Window (ms) the trend spans, ending at the alert's startsAt. Default 1h. */
  windowMs?: number;
}

/**
 * Build a REUSABLE, self-contained ECharts trend option for an alert/incident —
 * a time x-axis, a value y-axis, the value line, and a labeled dashed threshold
 * reference line, following the TFO chart standard. Intended as the fallback
 * "Trend Snapshot" rendering (when the backend SVG artifact is unavailable) and
 * usable from ANY module that shows an alert trend (incidents, alerts list,
 * dashboards, notifications preview). Feed the result to `<TfoChart :option>`.
 *
 * The series is a synthetic ramp toward the alert's observed `value` because the
 * runtime Alert carries no historical series; when real series data exists,
 * callers can override `series` on the returned option.
 */
export function buildAlertTrendOption(alert: Alert, opts: AlertTrendOptions = {}): EChartsOption {
  const {
    unit = "",
    accentColor = alertColor(alert),
    valueLabel = "Value",
    thresholdLabel = "Threshold",
    points = 24,
    windowMs = 60 * 60 * 1000,
  } = opts;

  const target = alert.value > 0 ? alert.value : 100;
  const base = target * 0.45;
  // Threshold reference: just below the breach peak (kept proportional to the
  // observed value since the runtime Alert carries no explicit threshold field).
  const threshold = target * 0.8;
  const endMs = alert.startsAt || Date.now();
  const stepMs = windowMs / (points - 1);
  const data: [number, number][] = Array.from({ length: points }, (_, i) => {
    const ratio = i / (points - 1);
    const v = base + (target - base) * ratio + Math.sin(i * 0.9) * (target * 0.03);
    return [endMs - windowMs + i * stepMs, Number(v.toFixed(2))];
  });

  return {
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "time",
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
      axisLabel: { color: "#94a3b8", fontSize: 10 },
    },
    yAxis: {
      type: "value",
      name: unit || valueLabel,
      nameTextStyle: { color: "#94a3b8", fontSize: 10 },
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      axisLabel: { color: "#94a3b8", fontSize: 10 },
    },
    series: [
      {
        name: valueLabel,
        type: "line",
        smooth: true,
        showSymbol: false,
        data,
        lineStyle: { width: 2.5, color: accentColor },
        itemStyle: { color: accentColor },
        areaStyle: { opacity: 0.08, color: accentColor },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: "#ef4444", type: "dashed", width: 1.4 },
          label: {
            formatter: `${thresholdLabel}: ${threshold.toFixed(2)}${unit}`,
            color: "#ef4444",
            fontSize: 10,
            position: "insideEndTop",
          },
          data: [{ yAxis: threshold }],
        },
      },
    ],
  };
}
