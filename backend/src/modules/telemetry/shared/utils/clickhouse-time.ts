/**
 * Parse a ClickHouse timestamp into epoch milliseconds anchored to UTC.
 *
 * ClickHouse returns DateTime / DateTime64 columns as strings of the form
 * `"YYYY-MM-DD HH:MM:SS[.mmm]"` with NO timezone designator, and the value is in
 * UTC. `new Date("YYYY-MM-DD HH:MM:SS")` — a space-separated, tz-less string —
 * is parsed as LOCAL time per the ECMAScript spec, so on a server whose process
 * timezone is not UTC (e.g. a container running `Asia/Jakarta`, UTC+7) the
 * parsed instant is shifted by the server's UTC offset. Time-series points then
 * land hours away from where they belong, and charts render EMPTY because those
 * points fall outside the requested / pinned time window (the dataZoom slider,
 * which fits to data extent, still shows the curve — the tell-tale symptom).
 *
 * Normalizing to an explicit UTC instant fixes this regardless of the server's
 * local timezone. Numeric inputs are treated as epoch seconds (< 1e12) or ms.
 */
export function parseClickHouseUtcMs(ts: unknown): number {
  if (typeof ts === "number") {
    return ts < 1e12 ? ts * 1000 : ts;
  }
  if (typeof ts === "string" && ts.length > 0) {
    // Already carries a tz designator (trailing `Z` or `±HH:MM`) → parse as-is.
    if (/[zZ]$/.test(ts) || /[+-]\d{2}:?\d{2}$/.test(ts)) {
      return new Date(ts).getTime();
    }
    // "YYYY-MM-DD HH:MM:SS[.mmm]" (ClickHouse UTC, no tz) → force UTC.
    const iso = ts.includes("T") ? ts : ts.replace(" ", "T");
    return new Date(`${iso}Z`).getTime();
  }
  return Date.now();
}
