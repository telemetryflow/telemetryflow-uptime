/**
 * Dependency-free alert snapshot renderer.
 *
 * Produces a self-contained SVG image (string) visualizing a single alert: a
 * severity-colored header, the alert title and caption, the current value
 * against the threshold, an optional trend series with the threshold drawn as a
 * dashed reference line, severity/priority badges, AND labeled axes — the
 * x-axis shows time ticks (so the window is readable) and the y-axis shows the
 * value unit (e.g. req/s, %, ms) plus a few value ticks.
 *
 * The output is intentionally pure SVG (no external assets, no DOM/canvas) so
 * it can be stored on disk, served via HTTP, inlined into email bodies, and
 * referenced by URL from chat-channel webhook payloads. Rendering is fully
 * deterministic: the same input (including ISO firedAt + windowMs) reproduces a
 * byte-identical SVG, which is what lets snapshots be recreated from stored JSON
 * metadata after the SVG file is cleaned up.
 */

export interface AlertSnapshotInput {
  /** Alert title (already formatted for display, e.g. "[CRITICAL] High CPU"). */
  title: string;
  /** Severity: critical | warning | info. Drives the accent color. */
  severity: string;
  /** Response priority badge (P1-P5). Optional. */
  priority?: string;
  /** Short human caption. Optional. */
  caption?: string;
  /** Current metric value at fire time. Optional. */
  currentValue?: number;
  /** Threshold the alert breached. Optional. */
  threshold?: number;
  /** Unit suffix for value/threshold AND the y-axis label (e.g. "%", "ms", "req/s"). Optional. */
  unit?: string;
  /** Label for the metric being plotted. Optional. */
  metricLabel?: string;
  /**
   * Historical series values (oldest -> newest) used to draw the trend line.
   * Optional; when omitted, a flat illustrative line is drawn.
   */
  series?: number[];
  /** When the alert fired (newest series point). Optional; used in the footer
   * timestamp AND to label the x-axis time range. Accepts Date or ISO string. */
  firedAt?: Date | string;
  /**
   * Duration (ms) the series spans, ending at firedAt. Used to label the x-axis
   * time ticks. Optional; defaults to 1 hour when the series has data.
   */
  windowMs?: number;
  /** Originating rule name. Optional; shown in the footer. */
  ruleName?: string;
  /** Instance lifecycle status (firing | resolved | acknowledged | …). Optional;
   * shown as a badge in the header. */
  status?: string;
  /** Alert labels (service, instance, namespace, environment, host, pod, …).
   * Optional; the most identifying ones render as context chips. */
  labels?: Record<string, string>;
  /** Free-form tags. Optional; render as context chips. */
  tags?: string[];
  /** Impacted resources. Optional; render as context chips. */
  impactedResources?: string[];
  /** How long the alert has been active (ms). Optional; shown in the footer. */
  durationMs?: number;
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#E5484D",
  warning: "#F5A623",
  info: "#3B82F6",
};

const STATUS_COLORS: Record<string, string> = {
  firing: "#E5484D",
  resolved: "#22A06B",
  acknowledged: "#F5A623",
  silenced: "#64748B",
  pending: "#8B5CF6",
};

// Threshold reference line colour — a neutral dark slate-gray, deliberately NOT
// the severity accent, so the dashed threshold stands apart from the trend line.
const THRESHOLD_COLOR = "#334155";

// Per-concept chip colours (keyed by the chip's leading label, lowercased, with
// underscores already normalised to spaces by buildContextChips). Each chip
// renders as a tinted pill in its concept colour; non-keyed chips (impacted
// resources / tags) use the slate default.
const CHIP_COLORS: Record<string, string> = {
  service: "#2563EB",
  "service name": "#2563EB",
  app: "#9333EA",
  instance: "#7C3AED",
  host: "#0891B2",
  hostname: "#0891B2",
  pod: "#4F46E5",
  "pod name": "#4F46E5",
  namespace: "#0D9488",
  cluster: "#16A34A",
  environment: "#D97706",
  env: "#D97706",
  region: "#DB2777",
};
const CHIP_DEFAULT_COLOR = "#475569";

function chipColorFor(label: string): string {
  const key = label.includes(":")
    ? label.split(":")[0].trim().toLowerCase()
    : "";
  return CHIP_COLORS[key] ?? CHIP_DEFAULT_COLOR;
}

// Label keys that most identify WHERE an alert fired — surfaced as context chips
// (first match wins per concept), in priority order.
const IDENTIFYING_LABEL_KEYS = [
  "service",
  "service_name",
  "app",
  "instance",
  "host",
  "hostname",
  "pod",
  "pod_name",
  "namespace",
  "cluster",
  "environment",
  "env",
  "region",
];

const CANVAS_WIDTH = 640;
const BASE_HEIGHT = 280;
const PADDING = 24;
const CHART_LEFT = 72; // left gutter: accent bar | rotated unit | value ticks | plot
const CHART_RIGHT = CANVAS_WIDTH - PADDING;
const BASE_CHART_TOP = 96;
const BASE_HEADER_HEIGHT = 80;
/** Per-render height (canvas + chart geometry shift with header lines). */
const GEO = {
  height: BASE_HEIGHT,
  headerHeight: BASE_HEADER_HEIGHT,
  chartTop: BASE_CHART_TOP,
  chartBottom: BASE_HEIGHT - 56,
};

interface ChartScale {
  min: number;
  max: number;
  span: number;
  yFor: (value: number) => number;
}

/**
 * Compute the shared y-scale from the series + threshold, with a small headroom
 * so points don't sit exactly on the axis edges. Falls back to a 0..1 scale when
 * there is no data.
 */
function computeScale(series: number[], threshold?: number): ChartScale {
  const values = series.length > 0 ? series : [threshold ?? 0, threshold ?? 1];
  const max = Math.max(...values, threshold ?? -Infinity);
  const min = Math.min(...values, threshold ?? Infinity);
  const span = max - min || 1;
  // Add ~8% headroom top/bottom so the line/threshold don't touch the edges.
  const padded = span * 0.08;
  const lo = min - padded;
  const hi = max + padded;
  const spanP = hi - lo || 1;
  return {
    min: lo,
    max: hi,
    span: spanP,
    yFor: (value: number) =>
      GEO.chartBottom - ((value - lo) / spanP) * (GEO.chartBottom - GEO.chartTop),
  };
}

/**
 * Render an alert snapshot SVG string.
 */
export function renderAlertSnapshotSvg(input: AlertSnapshotInput): string {
  const severity = (input.severity || "warning").toLowerCase();
  // Single headline accent for the WHOLE snapshot — the left bar, the trend
  // line/area, the breached value AND the bracketed title tag all share it, so
  // the colour reads as one. A RESOLVED alert is resolved-green everywhere; an
  // active alert uses its severity colour (critical red / warning amber / info
  // blue). (Previously only the title tag went green for resolved while the bar
  // and trend stayed the severity colour — the two never matched.)
  const isResolved =
    (input.status ?? "").toLowerCase() === "resolved" ||
    /^\[RESOLVED\]/i.test(input.title ?? "");
  const accent = isResolved
    ? STATUS_COLORS.resolved
    : SEVERITY_COLORS[severity] || SEVERITY_COLORS.warning;
  // The leading "[RESOLVED]/[CRITICAL]/…" title tag shares the headline accent
  // so it is always the same colour as the left bar and the trend line.
  const titleTagColor = accent;
  const title = escapeXml(input.title || "Alert");
  // Wrap BEFORE escaping — wrapping an already-escaped string splits XML
  // entities mid-sequence (&am|p;) and skews the width budget (the visible
  // 'overlaps/clipped' captions).
  const captionRaw = input.caption ?? "";
  const caption = captionRaw ? escapeXml(captionRaw) : "";
  const priority = input.priority ? escapeXml(input.priority) : "";
  const metricLabelRaw = input.metricLabel ?? "";
  const unit = input.unit ? escapeXml(input.unit) : "";
  const firedAtMs = toEpochMs(input.firedAt);

  const series = Array.isArray(input.series) ? input.series : [];
  const currentValue = input.currentValue;
  const threshold = input.threshold;
  const scale = computeScale(series, threshold);

  // Context chips (WHERE the alert fired): identifying labels + impacted
  // resources + tags. This is the biggest informativeness win — never fabricated,
  // only real values, de-duplicated and capped so the row stays one line.
  const chipLabels = buildContextChips(
    severity,
    input.labels,
    input.impactedResources,
    input.tags,
  );

  // Dynamic geometry: stack the header rows explicitly — title → caption →
  // value — so a caption never overlaps the big value (each row gets its own
  // band), and long titles/captions push everything below down.
  const titleLines = wrapText(input.title ?? "Alert", 58, 2).map(escapeXml);
  const captionLines = wrapText(captionRaw, 76, 3).map(escapeXml);
  const captionLineCount = captionLines.length;
  const TITLE_LINE_H = 20;
  const CAPTION_LINE_H = 16;
  const titleLastBaseline = PADDING + 18 + (titleLines.length - 1) * TITLE_LINE_H;
  const captionTop = titleLastBaseline + 18; // first caption baseline
  const captionLastBaseline =
    captionLineCount > 0
      ? captionTop + (captionLineCount - 1) * CAPTION_LINE_H
      : titleLastBaseline;
  const valueBaselineY = captionLastBaseline + 30; // big value sits below caption
  // Reserve a band under the header for the context-chip row when present.
  const chipsBandHeight = chipLabels.length > 0 ? 30 : 0;
  // Reserve a band for the metric-label (query) row ABOVE the chart. The query
  // is wrapped to up to 2 lines that fit the plot width so it never clips the
  // canvas edge, and the reserved height pushes the chart down so it never
  // overlaps the context chips or the top gridline.
  const METRIC_LABEL_MAX_CHARS = 84;
  const METRIC_LABEL_LINE_H = 14;
  const metricLines = metricLabelRaw
    ? wrapText(metricLabelRaw, METRIC_LABEL_MAX_CHARS, 2).map(escapeXml)
    : [];
  const metricBandHeight =
    metricLines.length > 0 ? metricLines.length * METRIC_LABEL_LINE_H + 10 : 0;
  GEO.headerHeight = valueBaselineY + 14;
  GEO.chartTop =
    BASE_CHART_TOP +
    (GEO.headerHeight - BASE_HEADER_HEIGHT) +
    chipsBandHeight +
    metricBandHeight;
  GEO.height =
    BASE_HEIGHT +
    (GEO.headerHeight - BASE_HEADER_HEIGHT) +
    chipsBandHeight +
    metricBandHeight;
  GEO.chartBottom = GEO.height - 56;

  const valueText =
    currentValue !== undefined && Number.isFinite(currentValue)
      ? `${formatNumber(currentValue)}${unit}`
      : "—";

  const thresholdText =
    threshold !== undefined && Number.isFinite(threshold)
      ? `${formatNumber(threshold)}${unit}`
      : null;

  // Caption with wordwrap: long captions previously rendered as ONE <text>
  // line and were clipped at the canvas edge. Wrap at ~76 chars into up to 2
  // lines (each escaped), laid out under the title.
  const captionBlock = captionLines
    .map(
      (line, i) =>
        `<text x="${PADDING}" y="${captionTop + i * CAPTION_LINE_H}" font-family="Inter, sans-serif" font-size="13" fill="#64748B">${line}</text>`,
    )
    .join("");

  // Breach delta — how far the current value is past the threshold. Always
  // correct (computed from the two real numbers), so it's shown even without a
  // unit: "▲ 15.5% over threshold" / "▼ 8% under threshold".
  const breachText = buildBreachText(currentValue, threshold);
  // Value colored by the headline accent whenever it breached the threshold in
  // EITHER direction (over ▲ or under ▼), matching the breach-delta text; neutral
  // only when exactly at threshold (no breach).
  const valueColor =
    breachText && currentValue !== undefined && threshold !== undefined && currentValue !== threshold
      ? accent
      : "#0F172A";

  // Meta block (threshold + breach) sits to the RIGHT of the value. Position it
  // past the (approx-measured) value text so a long value+unit like
  // "3.33 restarts" never overlaps the threshold caption; floor at the original
  // offset so short values keep the compact layout.
  const metaX = Math.max(
    PADDING + 160,
    PADDING + Math.ceil(approxTextWidth(valueText, 26)) + 30,
  );
  const valueBlock = `<text x="${PADDING}" y="${valueBaselineY}" font-family="Inter, sans-serif" font-size="26" font-weight="700" fill="${valueColor}">${valueText}</text>${
    thresholdText
      ? `<text x="${metaX}" y="${valueBaselineY - 12}" font-family="Inter, sans-serif" font-size="13" fill="#64748B">threshold ${thresholdText}</text>`
      : ""
  }${
    breachText
      ? `<text x="${metaX}" y="${valueBaselineY + 5}" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${accent}">${escapeXml(breachText)}</text>`
      : ""
  }`;

  // Status + priority badges, right-aligned in the header.
  const statusRaw = (input.status || "").toLowerCase();
  const statusColor = STATUS_COLORS[statusRaw] || SEVERITY_COLORS[severity] || "#64748B";
  const statusLabel = statusRaw ? escapeXml(statusRaw.toUpperCase()) : "";
  const statusW = 84;
  const priBadgeX = CANVAS_WIDTH - PADDING - 48;
  const statusBadge = statusLabel
    ? `<g><rect x="${priBadgeX - statusW - 6}" y="${PADDING}" width="${statusW}" height="22" rx="11" fill="${statusColor}" opacity="0.15"/><text x="${priBadgeX - 6 - statusW / 2}" y="${PADDING + 15}" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="${statusColor}" text-anchor="middle">${statusLabel}</text></g>`
    : "";

  const priorityBadge = priority
    ? `<g><rect x="${priBadgeX}" y="${PADDING}" width="48" height="22" rx="11" fill="${accent}" opacity="0.15"/><text x="${CANVAS_WIDTH - PADDING - 24}" y="${PADDING + 15}" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="${accent}" text-anchor="middle">${priority}</text></g>`
    : "";

  // Context-chip row (WHERE it fired) drawn in the reserved band under the header.
  const chipsRowBlock = buildChipsRow(chipLabels, GEO.headerHeight + 8);

  // Stack the wrapped query lines so the LAST sits 8px above the chart top line
  // and earlier lines rise into the reserved band (clear of the chips row).
  const metricLabelBlock = metricLines
    .map((line, i) => {
      const y =
        GEO.chartTop - 8 - (metricLines.length - 1 - i) * METRIC_LABEL_LINE_H;
      return `<text x="${CHART_LEFT}" y="${y}" font-family="Inter, sans-serif" font-size="11" fill="#94A3B8">${line}</text>`;
    })
    .join("");

  const yAxisBlock = buildYAxis(scale, unit);
  const xAxisBlock = buildXAxis(firedAtMs, input.windowMs, series.length > 0);
  const trendPath = buildTrendPolyline(series, scale, accent);
  const thresholdLine = thresholdText
    ? buildThresholdLine(threshold, scale)
    : "";

  // Footer (rule • fired • for) wrapped to a single width-fitting line so a long
  // rule name never clips the canvas edge. Built from RAW parts then escaped
  // (wrapping an already-escaped string could split an XML entity mid-sequence).
  const footerPartsRaw: string[] = [];
  if (input.ruleName) footerPartsRaw.push(`rule: ${input.ruleName}`);
  if (firedAtMs) footerPartsRaw.push(`fired: ${formatTime(firedAtMs)}`);
  if (input.durationMs !== undefined && input.durationMs > 0)
    footerPartsRaw.push(`for: ${formatDuration(input.durationMs)}`);
  const footerLine = footerPartsRaw.length
    ? (wrapText(footerPartsRaw.join("  •  "), 108, 1)[0] ?? "")
    : "";
  const footer = footerLine
    ? `<text x="${PADDING}" y="${GEO.height - 12}" font-family="Inter, sans-serif" font-size="10" fill="#94A3B8">${escapeXml(footerLine)}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${GEO.height}" viewBox="0 0 ${CANVAS_WIDTH} ${GEO.height}" font-family="Inter, sans-serif">
  <defs><linearGradient id="tfoAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0.22"/><stop offset="1" stop-color="${accent}" stop-opacity="0.02"/></linearGradient></defs>
  <rect x="0" y="0" width="${CANVAS_WIDTH}" height="${GEO.height}" fill="#FFFFFF"/>
  <rect x="0" y="0" width="6" height="${GEO.height}" fill="${accent}"/>
  <rect x="0" y="0" width="${CANVAS_WIDTH}" height="${GEO.headerHeight}" fill="#F8FAFC"/>
  ${titleLines
    .map((line, i) => {
      const y = PADDING + 18 + i * 20;
      let inner = line;
      if (i === 0) {
        const m = line.match(/^(\[[^\]]*\])([\s\S]*)$/);
        if (m) inner = `<tspan fill="${titleTagColor}">${m[1]}</tspan>${m[2]}`;
      }
      return `<text x="${PADDING}" y="${y}" font-family="Inter, sans-serif" font-size="16" font-weight="700" fill="#0F172A">${inner}</text>`;
    })
    .join("\n  ")}
  ${captionBlock}
  ${valueBlock}
  ${statusBadge}
  ${priorityBadge}
  ${chipsRowBlock}
  ${yAxisBlock}
  <line x1="${CHART_LEFT}" y1="${GEO.chartTop}" x2="${CHART_RIGHT}" y2="${GEO.chartTop}" stroke="#E2E8F0" stroke-width="1"/>
  <line x1="${CHART_LEFT}" y1="${GEO.chartBottom}" x2="${CHART_RIGHT}" y2="${GEO.chartBottom}" stroke="#CBD5E1" stroke-width="1"/>
  ${metricLabelBlock}
  ${thresholdLine}
  ${trendPath}
  ${xAxisBlock}
  ${footer}
</svg>`;
}

/**
 * Y-axis: the value unit (rotated, left edge) + 3 value ticks (max/mid/min).
 */
function buildYAxis(scale: ChartScale, unit: string): string {
  // Sit clear of the 6px accent bar (left) and the right-anchored value ticks.
  const labelX = 18;
  // The y-axis is ALWAYS labeled — callers rarely carry a unit on the rule,
  // so fall back to "value" rather than leaving the axis unlabeled.
  const unitLabel = unit || "value";
  const unitBlock = `<text x="${labelX}" y="${(GEO.chartTop + GEO.chartBottom) / 2}" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="#94A3B8" text-anchor="middle" transform="rotate(-90 ${labelX} ${(GEO.chartTop + GEO.chartBottom) / 2})">${escapeXml(unitLabel)}</text>`;
  const ticks = [scale.max, (scale.max + scale.min) / 2, scale.min];
  const tickBlock = ticks
    .map((v) => {
      const y = scale.yFor(v);
      return `<text x="${CHART_LEFT - 6}" y="${round(y + 3)}" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#94A3B8" text-anchor="end">${formatNumber(v)}</text>`;
    })
    .join("");
  return `${unitBlock}${tickBlock}`;
}

/**
 * X-axis: 3 time ticks (start / mid / end). The end is firedAt; the start is
 * firedAt - windowMs (default 1h). Only rendered when we can resolve a time.
 */
function buildXAxis(
  firedAtMs: number | null,
  windowMs: number | undefined,
  hasSeries: boolean,
): string {
  if (!firedAtMs) return "";
  const window = windowMs && windowMs > 0 ? windowMs : 3_600_000; // default 1h
  const startMs = firedAtMs - window;
  const labelY = GEO.chartBottom + 14;
  const xFor = (ms: number) => {
    const ratio = (ms - startMs) / window;
    return CHART_LEFT + ratio * (CHART_RIGHT - CHART_LEFT);
  };
  // If there's no series, the x-axis is illustrative — still label the range.
  void hasSeries;
  const ticks = [startMs, startMs + window / 2, firedAtMs];
  return ticks
    .map((ms, i) => {
      const x = xFor(ms);
      const anchor = i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle";
      return `<text x="${round(x)}" y="${labelY}" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#94A3B8" text-anchor="${anchor}">${formatTime(ms)}</text>`;
    })
    .join("");
}

function buildTrendPolyline(
  series: number[],
  scale: ChartScale,
  accent: string,
): string {
  if (series.length === 0) {
    // Flat illustrative baseline when no history is available.
    const y = scale.yFor(scale.min + scale.span / 2);
    return `<polyline points="${CHART_LEFT},${round(y)} ${CHART_RIGHT},${round(y)}" fill="none" stroke="#94A3B8" stroke-width="2" stroke-dasharray="4 4"/>`;
  }

  if (series.length === 1) {
    // Single sample: a one-point polyline draws NOTHING (zero length).
    // Draw a short solid segment + a small filled area through the point so the
    // trend, the dot and the threshold line stay meaningful from the first
    // evaluation.
    const y = scale.yFor(series[0]);
    const cx = (CHART_LEFT + CHART_RIGHT) / 2;
    const half = 36;
    const area = `<path d="M${round(cx - half)},${round(y)} L${round(cx + half)},${round(y)} L${round(cx + half)},${round(GEO.chartBottom)} L${round(cx - half)},${round(GEO.chartBottom)} Z" fill="url(#tfoAreaGrad)" stroke="none"/>`;
    const line = `<line x1="${round(cx - half)}" y1="${round(y)}" x2="${round(cx + half)}" y2="${round(y)}" stroke="${accent}" stroke-width="2"/>`;
    const dot = `<circle cx="${round(cx)}" cy="${round(y)}" r="3" fill="${accent}"/>`;
    return `${area}${line}${dot}`;
  }

  const stepX = (CHART_RIGHT - CHART_LEFT) / Math.max(series.length - 1, 1);

  // Shared coordinates drive the area fill, the line, and the markers.
  const coords = series.map((value, i) => ({
    x: round(CHART_LEFT + i * stepX),
    y: round(scale.yFor(value)),
  }));
  const first = coords[0];
  const last = coords[coords.length - 1];

  const points = coords.map((c) => `${c.x},${c.y}`).join(" ");

  // Filled area under the line down to the chart baseline (line-area chart).
  const areaPath = `M${first.x},${first.y} ${coords
    .slice(1)
    .map((c) => `L${c.x},${c.y}`)
    .join(" ")} L${last.x},${round(GEO.chartBottom)} L${first.x},${round(GEO.chartBottom)} Z`;
  const area = `<path d="${areaPath}" fill="url(#tfoAreaGrad)" stroke="none"/>`;

  const dots = coords
    .map((c) => `<circle cx="${c.x}" cy="${c.y}" r="2.5" fill="${accent}"/>`)
    .join("");

  return `${area}<polyline points="${points}" fill="none" stroke="${accent}" stroke-width="2"/>${dots}`;
}

function buildThresholdLine(threshold: number, scale: ChartScale): string {
  const y = scale.yFor(threshold);
  // Dark slate-gray (not the severity accent) so the threshold reads as a neutral
  // reference line, clearly distinct from the colored trend line.
  return `<line x1="${CHART_LEFT}" y1="${round(y)}" x2="${CHART_RIGHT}" y2="${round(y)}" stroke="${THRESHOLD_COLOR}" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${CHART_RIGHT}" y="${round(y - 4)}" font-family="Inter, sans-serif" font-size="10" fill="${THRESHOLD_COLOR}" text-anchor="end">threshold</text>`;
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return value.toString();
  return value.toFixed(2);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Parse firedAt (Date | ISO string) to epoch ms, or null if absent/invalid. */
function toEpochMs(firedAt: Date | string | undefined): number | null {
  if (firedAt === undefined || firedAt === null) return null;
  if (firedAt instanceof Date) return Number.isNaN(firedAt.getTime()) ? null : firedAt.getTime();
  const ms = Date.parse(firedAt);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Format epoch ms as a full stable datetime for axis/footer labels:
 * `Mon DD YYYY, h:mm AM/PM` (UTC). The old HH:mm-only labels couldn't be
 * correlated to an incident window across days/timezones.
 */
function formatTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const year = d.getUTCFullYear();
  const month = monthNames[d.getUTCMonth()];
  const day = d.getUTCDate();
  const hours24 = d.getUTCHours();
  const ampm = hours24 < 12 ? "AM" : "PM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${month} ${day} ${year}, ${hours12}:${pad(d.getUTCMinutes())} ${ampm}`;
}

/**
 * Wordwrap a (already XML-escaped) string into at most `maxLines` lines of
 * ~`maxChars` characters, breaking on spaces. Truncates with an ellipsis
 * when the text still overflows the budget.
 */
function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  if (!text) return [];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  let overflow = false;
  const commit = () => {
    if (current) {
      lines.push(current);
      current = "";
    }
  };
  for (let word of words) {
    // Hard-break a single word wider than a full line so a long, space-less
    // query/metric expression wraps instead of overflowing the canvas edge.
    while (word.length > maxChars) {
      if (lines.length >= maxLines) break;
      commit();
      if (lines.length >= maxLines) break;
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (lines.length >= maxLines) {
      overflow = true;
      break;
    }
    if (current.length === 0) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      commit();
      if (lines.length >= maxLines) {
        overflow = true;
        break;
      }
      current = word;
    }
  }
  if (lines.length < maxLines) commit();
  else if (current.length > 0) overflow = true;
  // Truncation guard: when the char/line budget cut content, end the last
  // (capped) line with an ellipsis so the displayed length stays bounded —
  // queries never overflow the snapshot, keeping every alert visually consistent.
  if (overflow && lines.length > 0) {
    const i = lines.length - 1;
    lines[i] = `${lines[i].slice(0, Math.max(1, maxChars - 1))}…`;
  }
  return lines.slice(0, maxLines);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Build the context-chip labels (WHERE the alert fired) from real data only:
 * identifying labels (first match per concept), impacted resources, then tags.
 * De-duplicated by rendered text and capped so the row stays a single line.
 */
function buildContextChips(
  severity: string,
  labels: Record<string, string> | undefined,
  impactedResources: string[] | undefined,
  tags: string[] | undefined,
): string[] {
  const chips: string[] = [];
  const seen = new Set<string>();
  const push = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    chips.push(t.length > 34 ? `${t.slice(0, 33)}…` : t);
  };

  void severity; // severity already shown in the title/accent; not repeated as a chip
  if (labels) {
    for (const k of IDENTIFYING_LABEL_KEYS) {
      const v = labels[k];
      if (v) push(`${k.replace(/_/g, " ")}: ${v}`);
    }
  }
  for (const r of impactedResources ?? []) push(r);
  for (const t of tags ?? []) push(t);
  return chips.slice(0, 6);
}

/** Render the context chips as a single horizontal row of rounded pills. */
function buildChipsRow(chips: string[], y: number): string {
  if (chips.length === 0) return "";
  let x = PADDING;
  const parts: string[] = [];
  for (const label of chips) {
    const w = Math.round(label.length * 5.9 + 18);
    if (x + w > CHART_RIGHT) break; // keep to one line
    const esc = escapeXml(label);
    const color = chipColorFor(label);
    parts.push(
      `<g><rect x="${x}" y="${y}" width="${w}" height="20" rx="10" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-opacity="0.45" stroke-width="1"/><text x="${x + w / 2}" y="${y + 14}" font-family="Inter, sans-serif" font-size="10" fill="${color}" text-anchor="middle">${esc}</text></g>`,
    );
    x += w + 6;
  }
  return parts.join("");
}

/**
 * Rough text width (px) for Inter bold at a given font size — used only to lay
 * out the value/threshold blocks without a DOM text metric. Per-character
 * em-fraction advances, deliberately a touch generous so blocks never overlap.
 */
function approxTextWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) {
    if (ch === " ") em += 0.3;
    else if (ch === "." || ch === "," || ch === ":") em += 0.3;
    else if (ch >= "0" && ch <= "9") em += 0.6;
    else if (ch >= "A" && ch <= "Z") em += 0.7;
    else if (ch >= "a" && ch <= "z") em += 0.58;
    else em += 0.6;
  }
  return em * fontSize;
}

/**
 * Human breach summary comparing the current value to the threshold. Always
 * exact (derived from the two numbers), so it is shown even without a unit.
 */
function buildBreachText(
  currentValue: number | undefined,
  threshold: number | undefined,
): string {
  if (
    currentValue === undefined ||
    threshold === undefined ||
    !Number.isFinite(currentValue) ||
    !Number.isFinite(threshold)
  ) {
    return "";
  }
  const delta = currentValue - threshold;
  if (delta === 0) return "at threshold";
  const dir = delta > 0 ? "over" : "under";
  const arrow = delta > 0 ? "▲" : "▼";
  if (threshold !== 0) {
    const pct = Math.abs((delta / threshold) * 100);
    return `${arrow} ${formatNumber(pct)}% ${dir} threshold`;
  }
  return `${arrow} ${formatNumber(Math.abs(delta))} ${dir} threshold`;
}

/** Compact duration: "3d 4h" / "2h 15m" / "45m" / "30s". */
function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}
