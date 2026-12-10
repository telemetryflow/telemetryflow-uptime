import dayjs from "dayjs";
import { useAppStore } from "@/store/app";
import { useTimeRangeStore } from "@/platform/stores/time-range";

/**
 * Convert epoch ms to a dayjs instance in the user-selected timezone.
 * Prefers useTimeRangeStore().timezone as the single source of truth;
 * falls back to appStore.chartTimezone for legacy callers.
 */
function tz(value: number | Date | string) {
  try {
    const trStore = useTimeRangeStore();
    const zone = trStore.timezone || "UTC";
    return zone === "UTC" ? dayjs.utc(value) : dayjs.utc(value).tz(zone);
  } catch {
    const appStore = useAppStore();
    const zone = appStore.chartTimezone;
    return zone === "UTC" ? dayjs.utc(value) : dayjs.utc(value).tz(zone);
  }
}

/**
 * Format timestamp to standard datetime format
 */
export function formatTimestamp(ts: number): string {
  return tz(ts).format("YYYY-MM-DD HH:mm:ss");
}

/**
 * Format date/timestamp to standard datetime format (YYYY-MM-DD HH:mm:ss)
 * Accepts Date object, ISO string, or timestamp number
 */
export function formatDateTime(
  date: Date | string | number | null | undefined,
): string {
  if (!date) return "—";
  const d = tz(date);
  return d.isValid() ? d.format("YYYY-MM-DD HH:mm:ss") : "—";
}

/**
 * Format timestamp to human readable format
 */
export function formatTime(ts: number): string {
  return tz(ts).format("YYYY-MM-DD HH:mm:ss");
}

/**
 * Format timestamp to short time format (HH:mm:ss)
 */
export function formatTimeShort(ts: number): string {
  return tz(ts).format("HH:mm:ss");
}

/**
 * Format timestamp to short date format (MMM D, HH:mm)
 * Used for displaying "Updated at" timestamps
 */
export function formatDateShort(ts: number): string {
  return tz(ts).format("MMM D, HH:mm");
}

/**
 * Format a timestamp in the given IANA timezone as "yyyy-mm-dd HH:mm:ss".
 * Falls back to UTC on invalid timezone strings.
 */
function fmtInTz(
  ts: number,
  timezone: string,
): { date: string; time: string; datetime: string } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(new Date(ts));
    const p: Record<string, string> = {};
    parts.forEach(({ type, value }) => {
      p[type] = value;
    });
    const date = `${p.year}-${p.month}-${p.day}`;
    const time = `${p.hour}:${p.minute}:${p.second}`;
    return { date, time, datetime: `${date} ${time}` };
  } catch {
    // Fallback to UTC
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, "0");
    const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
    return { date, time, datetime: `${date} ${time}` };
  }
}

/**
 * Format timestamps for bar chart categories.
 * Labels use the globally-selected timezone (IANA string, e.g. "Asia/Jakarta").
 * Same-day ranges show "HH:mm:ss"; multi-day ranges show "yyyy-mm-dd HH:mm:ss".
 *
 * @param timestamps - array of epoch-ms timestamps
 * @param rangeStart - start of the time range (epoch ms)
 * @param rangeEnd   - end of the time range (epoch ms)
 * @param timezone   - IANA timezone string from useTimeRangeStore().timezone
 */
export function formatBarChartCategories(
  timestamps: number[],
  rangeStart: number,
  rangeEnd: number,
  timezone?: string,
): string[] {
  if (timestamps.length === 0) return [];

  // Resolve effective timezone: prefer explicit arg, then appStore, then UTC.
  const resolvedTz = (() => {
    if (timezone) return timezone;
    try {
      const appStore = useAppStore();
      const z = appStore.chartTimezone;
      return z === "UTC" ? "UTC" : z;
    } catch {
      return "UTC";
    }
  })();

  const firstFmt = fmtInTz(timestamps[0], resolvedTz);
  const lastFmt = fmtInTz(timestamps[timestamps.length - 1], resolvedTz);
  const startFmt = fmtInTz(rangeStart, resolvedTz);
  const endFmt = fmtInTz(rangeEnd, resolvedTz);

  const spansMultipleDays =
    firstFmt.date !== lastFmt.date || startFmt.date !== endFmt.date;

  if (!spansMultipleDays) {
    // Same day — show only the time portion HH:mm:ss
    return timestamps.map((ts) => fmtInTz(ts, resolvedTz).time);
  }

  // Multiple days — always show full datetime yyyy-mm-dd HH:mm:ss
  return timestamps.map((ts) => fmtInTz(ts, resolvedTz).datetime);
}

/**
 * Format single timestamp for bar chart (legacy support)
 * @deprecated Use formatBarChartCategories for better date display
 */
export function formatBarChartTime(
  ts: number,
  _rangeStart?: number,
  _rangeEnd?: number,
  timezone?: string,
): string {
  try {
    const resolvedTz =
      timezone ??
      (() => {
        const appStore = useAppStore();
        return appStore.chartTimezone === "UTC"
          ? "UTC"
          : appStore.chartTimezone;
      })();
    return fmtInTz(ts, resolvedTz).time;
  } catch {
    return fmtInTz(ts, "UTC").time;
  }
}

/**
 * Format duration to human readable format
 * Converts milliseconds to appropriate unit (μs, ms, s)
 */
export function formatDuration(ms: number): string {
  ms = Number(ms);
  if (!Number.isFinite(ms)) return "—";
  if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
  if (ms < 1000) return `${ms.toFixed(2)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Format nanoseconds to human readable duration
 */
export function formatNanoseconds(ns: number): string {
  ns = Number(ns);
  if (!Number.isFinite(ns)) return "—";
  if (ns < 1000) return `${ns}ns`;
  if (ns < 1000000) return `${(ns / 1000).toFixed(2)}μs`;
  if (ns < 1000000000) return `${(ns / 1000000).toFixed(2)}ms`;
  return `${(ns / 1000000000).toFixed(2)}s`;
}

/**
 * Format bytes to human readable format (decimal units)
 * Supports: B, KB, MB, GB, TB, PB, EB
 * Uses consistent spacing: "1.5 GB"
 * Strips trailing zeros: "306.00 GB" -> "306 GB"
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  bytes = Number(bytes);
  if (!Number.isFinite(bytes)) return "—";
  if (bytes === 0) return "0 B";
  if (bytes < 0) return `-${formatBytes(-bytes, decimals)}`;

  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1,
  );
  const value = bytes / Math.pow(k, i);

  // Use appropriate decimal places based on value size
  const formattedValue =
    value < 10
      ? value.toFixed(decimals)
      : value < 100
        ? value.toFixed(1)
        : value.toFixed(0);

  return `${stripTrailingZeros(formattedValue)} ${sizes[i]}`;
}

/**
 * Format bytes to Kubernetes-style binary units
 * Supports: B, Ki, Mi, Gi, Ti, Pi, Ei
 * Uses consistent spacing: "1.5 Gi"
 * Strips trailing zeros: "306.00 Gi" -> "306 Gi"
 */
export function formatBytesK8s(bytes: number, decimals: number = 2): string {
  bytes = Number(bytes);
  if (!Number.isFinite(bytes)) return "—";
  if (bytes === 0) return "0 B";
  if (bytes < 0) return `-${formatBytesK8s(-bytes, decimals)}`;

  const k = 1024;
  const sizes = ["B", "Ki", "Mi", "Gi", "Ti", "Pi", "Ei"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    sizes.length - 1,
  );
  const value = bytes / Math.pow(k, i);

  // Use appropriate decimal places based on value size
  const formattedValue =
    value < 10
      ? value.toFixed(decimals)
      : value < 100
        ? value.toFixed(1)
        : value.toFixed(0);

  return `${stripTrailingZeros(formattedValue)} ${sizes[i]}`;
}

/**
 * Parse Kubernetes memory string to bytes
 * e.g., "4Gi" -> 4294967296, "512Mi" -> 536870912
 */
export function parseK8sMemory(memStr: string): number {
  const match = memStr.match(
    /^([\d.]+)\s*(Ki|Mi|Gi|Ti|Pi|Ei|K|M|G|T|P|E|B)?$/i,
  );
  if (!match) return 0;

  const value = parseFloat(match[1]);
  const unit = (match[2] || "B").toLowerCase();

  const multipliers: Record<string, number> = {
    b: 1,
    ki: 1024,
    mi: 1024 ** 2,
    gi: 1024 ** 3,
    ti: 1024 ** 4,
    pi: 1024 ** 5,
    ei: 1024 ** 6,
    k: 1000,
    m: 1000 ** 2,
    g: 1000 ** 3,
    t: 1000 ** 4,
    p: 1000 ** 5,
    e: 1000 ** 6,
  };

  return value * (multipliers[unit] || 1);
}

/**
 * Format number with thousand separators
 */
export function formatNumber(num: number): string {
  num = Number(num);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString();
}

/**
 * Strip trailing zeros from decimal numbers
 * e.g., "306.00" -> "306", "3.50" -> "3.5", "3.05" -> "3.05"
 */
function stripTrailingZeros(value: string): string {
  if (!value.includes(".")) return value;
  return value.replace(/\.?0+$/, "");
}

/**
 * Format large numbers with K, M, B suffixes
 * Used for stat panels and dashboards
 *
 * @param num - Number to format
 * @param decimals - Number of decimal places (default: 2 for values < 10, 1 for values < 100, 0 for larger)
 * @returns Formatted string like "1.5K", "2.3M", "1B"
 */
export function formatCompactNumber(num: number | string): string {
  // Handle null/undefined/NaN/Infinity
  if (num == null || (typeof num === "number" && !isFinite(num))) return "0";

  // Try to parse numeric strings
  if (typeof num === "string") {
    const parsed = parseFloat(num);
    if (!isNaN(parsed)) {
      num = parsed;
    } else {
      return num;
    }
  }

  // Handle zero
  if (num === 0) return "0";

  // Handle negative numbers
  if (num < 0) return `-${formatCompactNumber(-num)}`;

  const suffixes = ["", "K", "M", "B", "T"];
  // Clamp to 0 so fractional values (0 < num < 1) don't produce negative tier
  const tier = Math.max(0, Math.floor(Math.log10(Math.abs(num)) / 3));

  // If number is small (< 1000): integer → no decimals, decimal → up to 2 places
  if (tier === 0) {
    if (Number.isInteger(num)) return num.toString();
    return stripTrailingZeros(num.toFixed(2));
  }

  // Ensure tier doesn't exceed our suffixes
  const safeTier = Math.min(tier, suffixes.length - 1);
  const suffix = suffixes[safeTier];
  const scale = Math.pow(10, safeTier * 3);
  const scaled = num / scale;

  // Integer scaled → no decimals, otherwise up to 2
  if (Number.isInteger(scaled)) return `${scaled}${suffix}`;
  return `${stripTrailingZeros(scaled.toFixed(2))}${suffix}`;
}

/**
 * Format number with metric suffixes (K, M, G, T)
 * Used specifically for dashboard metrics and technical measurements
 *
 * @param num - Number to format
 * @returns Formatted string like "1.5K", "2.3M", "1.2G", "5T"
 */
export function formatMetricNumber(num: number | string): string {
  // Try to parse numeric strings
  if (typeof num === "string") {
    const parsed = parseFloat(num);
    if (!isNaN(parsed)) {
      num = parsed;
    } else {
      return num;
    }
  }

  // Handle zero
  if (num === 0) return "0";

  // Handle negative numbers
  if (num < 0) return `-${formatMetricNumber(-num)}`;

  const suffixes = ["", "K", "M", "G", "T"]; // Metric suffixes
  // Clamp to 0 so fractional values (0 < num < 1) don't produce negative tier
  const tier = Math.max(0, Math.floor(Math.log10(Math.abs(num)) / 3));

  // If number is small (< 1000): integer → no decimals, decimal → up to 2 places
  if (tier === 0) {
    if (Number.isInteger(num)) return num.toString();
    return stripTrailingZeros(num.toFixed(2));
  }

  // Ensure tier doesn't exceed our suffixes
  const safeTier = Math.min(tier, suffixes.length - 1);
  const suffix = suffixes[safeTier];
  const scale = Math.pow(10, safeTier * 3);
  const scaled = num / scale;

  // Integer scaled → no decimals, otherwise up to 2
  if (Number.isInteger(scaled)) return `${scaled}${suffix}`;
  return `${stripTrailingZeros(scaled.toFixed(2))}${suffix}`;
}

/**
 * STAT-CARD value formatter — the SINGLE source of truth for how a `TfoStatCard`
 * (and its `size="small"` variant) renders a raw unitless/count number. Keeps
 * KPI values human-readable with at most THREE decimal digits, using an SI-style
 * prefix ladder in BOTH directions (uppercase K/M/B/T up; milli/micro/nano/pico
 * down), and scientific e-notation only beyond that ladder:
 *
 *   • |x| ≥ 1e15 (beyond T)   → scientific  (1.5e18)
 *   • 1e3 … 1e15              → K / M / B / T   (45000 → "45K", 1_234_567 →
 *                               "1.235M", 2.3e9 → "2.3B", 1e12 → "1T")
 *   • 1 … 1e3                 → plain decimal   (42 → "42", 3.14159 → "3.142")
 *   • 1e-3 … 1                → milli "m"       (0.5 → "500m", 0.015 → "15m")
 *   • 1e-6 … 1e-3             → micro "µ"       (0.0000234 → "23.4µ")
 *   • 1e-9 … 1e-6             → nano  "n"       (0.0000000234 → "23.4n")
 *   • 1e-12 … 1e-9            → pico  "p"
 *   • 0 < |x| < 1e-12 (beyond pico) → scientific  (5e-15 → "5e-15")
 *
 * All tiers round to ≤3 decimals with trailing zeros trimmed. Non-finite / NaN
 * → "0" (KPI tiles must never render blank or "NaN"). Sign is always preserved.
 * Tune the scientific cut-overs from ONE place via STAT_SCI_ABOVE /
 * STAT_SCI_BELOW. Units (bytes/ms/percent) are NOT handled here — the stat card
 * formats those via formatBytes / formatDuration / formatPercent.
 */
export const STAT_SCI_ABOVE = 1e15;
export const STAT_SCI_BELOW = 1e-12;

/** Round to ≤3 decimals and drop trailing zeros / dangling dot. */
function trimTo3(v: number): string {
  if (Number.isInteger(v)) return String(v);
  return stripTrailingZeros(v.toFixed(3));
}

/** Scientific notation with a ≤3-digit mantissa and a clean exponent. */
function toScientific(n: number): string {
  const [mantissa, exp] = n.toExponential(3).split("e");
  return `${stripTrailingZeros(mantissa)}e${Number(exp)}`;
}

export function formatStatValue(num: number | string): string {
  const n = typeof num === "number" ? num : Number(num);
  if (!Number.isFinite(n)) return "0";
  if (n === 0) return "0";

  const abs = Math.abs(n);

  // Beyond the SI ladder (either direction) → scientific e-notation.
  if (abs >= STAT_SCI_ABOVE || abs < STAT_SCI_BELOW) return toScientific(n);

  // Large magnitudes → uppercase compact suffix ladder.
  if (abs >= 1e12) return `${trimTo3(n / 1e12)}T`;
  if (abs >= 1e9) return `${trimTo3(n / 1e9)}B`;
  if (abs >= 1e6) return `${trimTo3(n / 1e6)}M`;
  if (abs >= 1e3) return `${trimTo3(n / 1e3)}K`;

  // 1 ≤ |x| < 1000 → plain decimal.
  if (abs >= 1) return trimTo3(n);

  // Sub-unit magnitudes → SI small prefixes (milli / micro / nano / pico).
  if (abs >= 1e-3) return `${trimTo3(n / 1e-3)}m`;
  if (abs >= 1e-6) return `${trimTo3(n / 1e-6)}µ`;
  if (abs >= 1e-9) return `${trimTo3(n / 1e-9)}n`;
  return `${trimTo3(n / 1e-12)}p`;
}

/**
 * Format percentage
 */
export function formatPercent(value: number, decimals: number = 2): string {
  value = Number(value);
  if (!Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return `${value}%`;
  return `${value.toFixed(decimals)}%`;
}

/**
 * Format timestamp to age string (e.g., "2d5h", "3h10m", "45m")
 * Used for Kubernetes resource age display
 */
export function formatAge(timestamp: number | string | Date): string {
  const ms =
    typeof timestamp === "number" ? timestamp : new Date(timestamp).getTime();
  if (isNaN(ms)) return "-";
  const diff = Date.now() - ms;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) return `${days}d${hours}h`;
  if (hours > 0) return `${hours}h${minutes}m`;
  return `${minutes}m`;
}

/**
 * Format timestamp to relative time string (e.g., "5m ago", "2h ago", "3d ago")
 * Used for "last seen", "updated at" displays
 */
export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

/**
 * Format milliseconds for chart y-axis labels — keeps the "ms" unit visible
 * but abbreviates large values for readability:
 *   0–999      → "420ms"
 *   1000–999999 → "2.1k ms"
 *   ≥1000000   → "1.2M ms"
 */
export function fmtAxisMs(v: number): string {
  v = Number(v);
  if (!Number.isFinite(v)) return "0";
  const abs = Math.abs(v);
  if (abs === 0) return "0";
  if (abs >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${+(v / 1_000).toFixed(1)}K`;
  // Sub-millisecond → human-readable SI: 0.0077 → "7.7m", 2.34e-5 → "23.4µ"
  if (abs < 1) {
    if (abs < 1e-3) return `${+(v * 1e6).toPrecision(3)}µ`;
    return `${+(v * 1e3).toPrecision(3)}m`;
  }
  // 1..1000 → cap to 2 decimals so long floats (19.915857376416636) never
  // overflow the legend stat box; `+` trims trailing zeros (19.90 → 19.9).
  return String(+v.toFixed(2));
}

/**
 * Format generic counts/rates for chart y-axis labels, tooltips, and legend
 * MIN/MAX/AVG/LAST stats. Delegates to `formatStatValue` so GRAPH values read
 * identically to the stat-card KPIs: uppercase K/M/B/T up, SI milli/micro/nano/
 * pico down, ≤3 decimals, scientific only beyond the ladder (45000 → "45K",
 * 2.3e9 → "2.3B", 0.0077 → "7.7m", 2.34e-5 → "23.4µ"). null / undefined / NaN /
 * Infinity all collapse to "0" so a missing value still renders a readable point.
 */
export function fmtAxisNum(v: number): string {
  return formatStatValue(Number(v));
}

/**
 * Format percentage values for chart y-axis labels.
 * Strips unnecessary decimals: 1.0 → "1%", 1.5 → "1.5%"
 */
export function fmtAxisPct(v: number): string {
  v = Number(v);
  if (!Number.isFinite(v)) return "0%";
  return Number.isInteger(v) ? `${v}%` : `${+v.toFixed(1)}%`;
}

/**
 * GLOBAL human-readable value formatter — the single source of truth for how a
 * chart's values render, chosen by the chart's `unit`. Used by the y-axis labels,
 * the tooltip values, AND the legend-panel MIN/MAX/AVG/LAST stats so all three
 * always read identically (1.2k / 3.4 GB / 420ms / 45% / 536.5B) instead of a
 * raw long number. Large counts/rates scale all the way to k/M/B/T (never cap at
 * "M" and overflow the column).
 */
export function humanAxisFormatter(unit?: string): (v: number) => string {
  const u = (unit || "").toLowerCase();
  if (u === "%" || u === "percent" || u === "pct") return fmtAxisPct;
  if (u === "bytes" || u === "b") return (v: number) => formatBytes(v);
  if (u === "ms" || u === "millisecond" || u === "milliseconds")
    return fmtAxisMs;
  return fmtAxisNum;
}

/**
 * Format a DURATION expressed in milliseconds → ms / s / m / h / d.
 * Distinct from `formatDuration` (which stops at seconds) — reports need the
 * larger buckets so MTTR-style values read as "2.3 m" / "1.4 h", not "138000ms".
 */
function humanizeDurationMs(ms: number): string {
  const abs = Math.abs(ms);
  if (abs < 1000)
    return `${stripTrailingZeros(ms.toFixed(abs < 1 ? 2 : 0))} ms`;
  const seconds = ms / 1000;
  if (Math.abs(seconds) < 60)
    return `${stripTrailingZeros(seconds.toFixed(1))} s`;
  const minutes = seconds / 60;
  if (Math.abs(minutes) < 60)
    return `${stripTrailingZeros(minutes.toFixed(1))} m`;
  const hours = minutes / 60;
  if (Math.abs(hours) < 24) return `${stripTrailingZeros(hours.toFixed(1))} h`;
  return `${stripTrailingZeros((hours / 24).toFixed(1))} d`;
}

/**
 * UNIT-AWARE humanizer for report metric/table VALUES — the single frontend
 * source of truth for turning a numeric `value` + `unit` string into a compact,
 * human-readable label (mirrors the backend `humanizeMetricValue` in
 * `report-format.util.ts`). Built ON TOP of formatBytes / formatNumber /
 * formatPercent (DRY). Non-finite → "—" (never fabricate a value).
 *
 *  - bytes / B (+ /s rate)  → 1024-base KB/MB/GB/TB via formatBytes ("1.2 GB", "1.2 GB/s")
 *  - ns / µs / ms / seconds → ms / s / m / h / d
 *  - percent / %            → up to 2 decimals, trailing zeros trimmed, "%" suffix
 *  - count / "" / none      → thousands separators / k·M·B abbreviation (fmtMetric ladder)
 *  - unknown / currency     → number with separators + " " + the unit string
 */
export function humanizeMetric(
  value: number | string | null | undefined,
  unit?: string,
): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "—";

  const u = (unit || "").trim().toLowerCase();

  // bytes + scaled byte units (kb/mb/gb/tb) with optional /s rate suffix.
  // Normalise the value to raw bytes first, then re-run the byte ladder so a
  // value already expressed in MB (e.g. 24454151.9 MB) rolls up to TB instead
  // of rendering the raw scaled number.
  const byteRate = /\/s(ec)?$|ps$/.test(u);
  const byteBase = u.replace(/\/s(ec)?$|ps$/, "");
  const BYTE_MULT: Record<string, number> = {
    bytes: 1,
    b: 1,
    kb: 1024,
    kib: 1024,
    kilobytes: 1024,
    mb: 1024 ** 2,
    mib: 1024 ** 2,
    megabytes: 1024 ** 2,
    gb: 1024 ** 3,
    gib: 1024 ** 3,
    gigabytes: 1024 ** 3,
    tb: 1024 ** 4,
    tib: 1024 ** 4,
    terabytes: 1024 ** 4,
  };
  if (byteBase in BYTE_MULT) {
    const bytesVal = formatBytes(num * BYTE_MULT[byteBase]);
    return byteRate ? `${bytesVal}/s` : bytesVal;
  }

  // durations → normalise to ms then scale
  if (u === "ns" || u === "nanosecond" || u === "nanoseconds")
    return humanizeDurationMs(num / 1e6);
  if (u === "µs" || u === "us" || u === "microsecond" || u === "microseconds")
    return humanizeDurationMs(num / 1e3);
  if (u === "ms" || u === "millisecond" || u === "milliseconds")
    return humanizeDurationMs(num);
  if (
    u === "s" ||
    u === "sec" ||
    u === "secs" ||
    u === "second" ||
    u === "seconds"
  ) {
    return humanizeDurationMs(num * 1000);
  }

  // percent
  if (u === "%" || u === "percent" || u === "pct") {
    return `${stripTrailingZeros(num.toFixed(2))}%`;
  }

  // count / none → thousands separators, abbreviate very large magnitudes
  if (u === "" || u === "count" || u === "none") {
    const abs = Math.abs(num);
    if (abs >= 1e12) return `${stripTrailingZeros((num / 1e12).toFixed(1))}T`;
    if (abs >= 1e9) return `${stripTrailingZeros((num / 1e9).toFixed(1))}B`;
    if (abs >= 1e6) return `${stripTrailingZeros((num / 1e6).toFixed(1))}M`;
    return Number.isInteger(num)
      ? formatNumber(num)
      : stripTrailingZeros(num.toFixed(2));
  }

  // unknown / currency-ish unit → number + " " + unit
  const n = Number.isInteger(num)
    ? formatNumber(num)
    : stripTrailingZeros(num.toFixed(2));
  return `${n} ${unit}`.trimEnd();
}

/**
 * Humanize a numeric TABLE CELL whose column name implies a unit
 * (bytes / ms / percent / duration / count). Returns the raw value untouched
 * for non-numeric cells (strings, badges) and "—" for empty. Used by the report
 * viewer/preview datatables so cells like `networkIn` / `avgResponseTime` /
 * `uptime` render human-readable instead of raw longs.
 */
export function humanizeCell(value: unknown, columnKey: string): string {
  if (value == null || value === "") return "—";
  if (typeof value !== "number") {
    const n = Number(value);
    if (!Number.isFinite(n) || String(value).trim() === "")
      return String(value);
    return humanizeCellNumber(n, columnKey);
  }
  return humanizeCellNumber(value, columnKey);
}

/** Column-key → unit heuristic, then delegate to humanizeMetric. */
function humanizeCellNumber(num: number, columnKey: string): string {
  const k = columnKey.toLowerCase();
  if (/(bytes|networkin|networkout|traffic|storage|memory|disk|size)/.test(k)) {
    return humanizeMetric(num, "bytes");
  }
  if (/(ms|latency|response|duration|mttr|mtta)/.test(k)) {
    return humanizeMetric(num, "ms");
  }
  if (/(percent|pct|uptime|usage|utilization|ratio|rate$)/.test(k)) {
    return humanizeMetric(num, "%");
  }
  return humanizeMetric(num, "count");
}

/**
 * Format seconds to time window string (e.g., "30s", "5m", "2h")
 * Used for alert time windows
 */
export function formatTimeWindow(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}
