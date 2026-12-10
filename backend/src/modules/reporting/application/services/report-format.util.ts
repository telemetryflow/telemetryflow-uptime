/**
 * report-format.util.ts
 *
 * Unit-aware humanizer for report section metric/table VALUES. Report sections
 * carry a numeric `value` + a `unit` string (bytes / ms / ns / percent / count /
 * currency / …). This helper turns that raw pair into a compact, human-readable
 * string for the EMAIL path (daily / weekly / monthly builders in
 * ReportGenerated.handler). It formats at the presentation/email seam ONLY — the
 * section services' numeric `value` + `unit` shape is left untouched so charts
 * and trends stay numeric.
 *
 * Semantics mirror the frontend `humanizeMetric()` in `frontend/src/utils/format.ts`
 * (two codebases, identical behavior).
 *
 * Rules:
 *  - Non-finite (null / undefined / NaN / Infinity) → "—" (never invent a value).
 *  - bytes / B (+ /s rate variants)   → KB/MB/GB/TB, 1024 base, e.g. "1.2 GB", "1.2 GB/s".
 *  - ms / ns / µs / seconds durations → ms / s / m / h / d, scaled sensibly.
 *  - percent / %                      → up to 2 decimals, trailing zeros trimmed, "%" suffix.
 *  - count / "" / none                → thousands separators, abbreviated when very large.
 *  - unknown / currency-ish unit      → number with separators + " " + the unit string.
 */

const EMPTY = "—";

/** Trim trailing zeros from a fixed-decimal string: "1.20" → "1.2", "3.00" → "3". */
function stripTrailingZeros(value: string): string {
  if (!value.includes(".")) return value;
  return value.replace(/\.?0+$/, "");
}

/** Thousands-separated integer/decimal, abbreviating very large magnitudes to k/M/B/T. */
function humanizeCount(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${stripTrailingZeros((value / 1e12).toFixed(1))}T`;
  if (abs >= 1e9) return `${stripTrailingZeros((value / 1e9).toFixed(1))}B`;
  if (abs >= 1e6) return `${stripTrailingZeros((value / 1e6).toFixed(1))}M`;
  // Under 1M: plain thousands separators (integers) or up to 2 decimals.
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  return stripTrailingZeros(value.toFixed(2));
}

/** 1024-base byte scaling, with an optional rate suffix (e.g. "/s"). */
function humanizeBytes(value: number, rateSuffix = ""): string {
  if (value === 0) return `0 B${rateSuffix}`;
  const negative = value < 0;
  let v = Math.abs(value);
  const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  const i = Math.min(Math.floor(Math.log(v) / Math.log(1024)), units.length - 1);
  v = v / Math.pow(1024, i);
  // Fewer decimals as the number grows so it stays compact.
  const decimals = v < 10 ? 2 : v < 100 ? 1 : 0;
  return `${negative ? "-" : ""}${stripTrailingZeros(v.toFixed(decimals))} ${units[i]}${rateSuffix}`;
}

/** Duration given in MILLISECONDS → ms / s / m / h / d. */
function humanizeMs(ms: number): string {
  const abs = Math.abs(ms);
  if (abs < 1000) return `${stripTrailingZeros(ms.toFixed(abs < 1 ? 2 : 0))} ms`;
  const seconds = ms / 1000;
  if (Math.abs(seconds) < 60) return `${stripTrailingZeros(seconds.toFixed(1))} s`;
  const minutes = seconds / 60;
  if (Math.abs(minutes) < 60) return `${stripTrailingZeros(minutes.toFixed(1))} m`;
  const hours = minutes / 60;
  if (Math.abs(hours) < 24) return `${stripTrailingZeros(hours.toFixed(1))} h`;
  return `${stripTrailingZeros((hours / 24).toFixed(1))} d`;
}

/** Percent → up to 2 decimals, trailing zeros trimmed, "%" suffix. */
function humanizePercent(value: number): string {
  return `${stripTrailingZeros(value.toFixed(2))}%`;
}

/**
 * Turn a numeric metric/table value + optional unit into a human-readable string.
 * Returns "—" for any non-finite input (no fabrication).
 */
export function humanizeMetricValue(value: unknown, unit?: string): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return EMPTY;

  const u = (unit || "").trim().toLowerCase();

  // ── bytes + scaled byte units (kb/mb/gb/tb), optional "/s" rate ────────────
  // Normalise to raw bytes first so a value already in MB (e.g. 24454151.9 MB)
  // rolls up to TB instead of printing the raw scaled number.
  const byteRate = /\/s(ec)?$|ps$/.test(u);
  const byteBase = u.replace(/\/s(ec)?$|ps$/, "");
  const byteMult: Record<string, number> = {
    bytes: 1, b: 1,
    kb: 1024, kib: 1024, kilobytes: 1024,
    mb: 1024 ** 2, mib: 1024 ** 2, megabytes: 1024 ** 2,
    gb: 1024 ** 3, gib: 1024 ** 3, gigabytes: 1024 ** 3,
    tb: 1024 ** 4, tib: 1024 ** 4, terabytes: 1024 ** 4,
  };
  if (Object.prototype.hasOwnProperty.call(byteMult, byteBase)) {
    return humanizeBytes(num * byteMult[byteBase], byteRate ? "/s" : "");
  }

  // ── durations ─────────────────────────────────────────────────────────────
  if (u === "ns" || u === "nanosecond" || u === "nanoseconds") {
    return humanizeMs(num / 1e6); // ns → ms
  }
  if (u === "µs" || u === "us" || u === "microsecond" || u === "microseconds") {
    return humanizeMs(num / 1e3); // µs → ms
  }
  if (u === "ms" || u === "millisecond" || u === "milliseconds") {
    return humanizeMs(num);
  }
  if (u === "s" || u === "sec" || u === "secs" || u === "second" || u === "seconds") {
    return humanizeMs(num * 1000); // seconds → ms, then scale to s/m/h/d
  }

  // ── percent ────────────────────────────────────────────────────────────────
  if (u === "%" || u === "percent" || u === "pct") return humanizePercent(num);

  // ── count / none ────────────────────────────────────────────────────────────
  if (u === "" || u === "count" || u === "none") return humanizeCount(num);

  // ── unknown / currency-ish unit → number + " " + unit ────────────────────────
  return `${humanizeCount(num)} ${unit}`.trimEnd();
}
