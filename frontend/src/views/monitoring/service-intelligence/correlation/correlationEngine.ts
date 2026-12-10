/**
 * correlationEngine — pure, framework-free math for the centralized cross-signal
 * Correlation hub.
 *
 * Every signal is a real [tsMs, value][] time-series pulled from an EXISTING
 * Service Intelligence endpoint (RED from traces, USE/resources from infra/agent,
 * network I/O, and log-volume / error-log series derived from correlated logs).
 * These functions align heterogeneous series onto a shared time grid and compute
 * Pearson correlation so the UI can show "what moves with this metric" across
 * Traces, Logs, Network, Infra, and Agent WITHOUT opening each feature one by one.
 *
 * Nothing here fabricates data: a signal with too few overlapping points, or zero
 * variance, yields a null correlation (rendered as "—"), never a made-up number.
 */

export type SignalSource =
  | "traces"
  | "logs"
  | "network"
  | "infra"
  | "agent";

export type TimePoint = [number, number];

export interface SignalSeries {
  /** Stable id, e.g. "traces.errorRate". */
  key: string;
  /** Human label (already i18n-resolved by the caller). */
  label: string;
  source: SignalSource;
  /** Display unit, e.g. "%", "ms", "req/min", "mCPU", "Mi", "B/s", "count". */
  unit: string;
  points: TimePoint[];
}

export interface CorrelationCell {
  a: string;
  b: string;
  /** Pearson r in [-1, 1], or null when it cannot be computed. */
  r: number | null;
  /** Number of overlapping buckets the correlation was computed from. */
  n: number;
}

export interface RankedCorrelation {
  key: string;
  label: string;
  source: SignalSource;
  unit: string;
  r: number | null;
  n: number;
}

/** Minimum overlapping buckets required before a correlation is trustworthy. */
export const MIN_OVERLAP = 3;

const MIN_STEP_MS = 1_000;
const DEFAULT_STEP_MS = 60_000;
const TARGET_BUCKETS = 60;

/**
 * Pearson product-moment correlation over two equal-length numeric arrays.
 * Returns null when there are fewer than MIN_OVERLAP pairs or either series has
 * zero variance (a flat line correlates with nothing meaningfully).
 */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < MIN_OVERLAP) return null;

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let covXY = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    covXY += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  if (varX <= 0 || varY <= 0) return null;
  const r = covXY / Math.sqrt(varX * varY);
  // Clamp tiny floating-point overshoot past ±1.
  if (r > 1) return 1;
  if (r < -1) return -1;
  return Math.round(r * 1000) / 1000;
}

/** Floor a timestamp to the start of its step-sized bucket. */
export function bucketStart(tsMs: number, stepMs: number): number {
  return Math.floor(tsMs / stepMs) * stepMs;
}

/**
 * Choose a bucket step (ms) so the combined series resample to roughly
 * TARGET_BUCKETS points. Falls back to one minute when the range is unknown.
 */
export function chooseStep(seriesList: SignalSeries[]): number {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const s of seriesList) {
    for (const [ts] of s.points) {
      if (ts < min) min = ts;
      if (ts > max) max = ts;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return DEFAULT_STEP_MS;
  }
  return Math.max(MIN_STEP_MS, Math.round((max - min) / TARGET_BUCKETS));
}

/**
 * Resample a point series onto a step grid, averaging all values that fall in
 * the same bucket. Returns a Map keyed by bucket-start timestamp.
 */
export function resampleToGrid(
  points: TimePoint[],
  stepMs: number,
): Map<number, number> {
  const sums = new Map<number, { sum: number; count: number }>();
  for (const [ts, value] of points) {
    if (!Number.isFinite(ts) || !Number.isFinite(value)) continue;
    const bucket = bucketStart(ts, stepMs);
    const acc = sums.get(bucket);
    if (acc) {
      acc.sum += value;
      acc.count += 1;
    } else {
      sums.set(bucket, { sum: value, count: 1 });
    }
  }
  const out = new Map<number, number>();
  for (const [bucket, { sum, count }] of sums) {
    out.set(bucket, sum / count);
  }
  return out;
}

/**
 * Correlate two signals by aligning on the buckets they BOTH have, then running
 * Pearson. Returns { r, n } where n is the overlap count.
 */
export function correlatePair(
  a: SignalSeries,
  b: SignalSeries,
  stepMs: number,
): { r: number | null; n: number } {
  const ga = resampleToGrid(a.points, stepMs);
  const gb = resampleToGrid(b.points, stepMs);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [bucket, av] of ga) {
    const bv = gb.get(bucket);
    if (bv !== undefined) {
      xs.push(av);
      ys.push(bv);
    }
  }
  return { r: pearson(xs, ys), n: xs.length };
}

/** Full pairwise correlation matrix (upper triangle mirrored, diagonal r=1). */
export function correlationMatrix(
  seriesList: SignalSeries[],
  stepMs = chooseStep(seriesList),
): CorrelationCell[] {
  const cells: CorrelationCell[] = [];
  for (let i = 0; i < seriesList.length; i++) {
    for (let j = 0; j < seriesList.length; j++) {
      if (i === j) {
        cells.push({ a: seriesList[i].key, b: seriesList[j].key, r: 1, n: 0 });
        continue;
      }
      if (j < i) {
        // Mirror the already-computed lower pair.
        const mirror = cells.find(
          (c) => c.a === seriesList[j].key && c.b === seriesList[i].key,
        );
        cells.push({
          a: seriesList[i].key,
          b: seriesList[j].key,
          r: mirror?.r ?? null,
          n: mirror?.n ?? 0,
        });
        continue;
      }
      const { r, n } = correlatePair(seriesList[i], seriesList[j], stepMs);
      cells.push({ a: seriesList[i].key, b: seriesList[j].key, r, n });
    }
  }
  return cells;
}

/**
 * Rank every OTHER signal by how strongly it correlates with the primary signal.
 * Sorted by absolute r descending; uncomputable pairs (null r) sink to the end.
 */
export function rankAgainst(
  seriesList: SignalSeries[],
  primaryKey: string,
  stepMs = chooseStep(seriesList),
): RankedCorrelation[] {
  const primary = seriesList.find((s) => s.key === primaryKey);
  if (!primary) return [];
  const ranked: RankedCorrelation[] = [];
  for (const s of seriesList) {
    if (s.key === primaryKey) continue;
    const { r, n } = correlatePair(primary, s, stepMs);
    ranked.push({
      key: s.key,
      label: s.label,
      source: s.source,
      unit: s.unit,
      r,
      n,
    });
  }
  ranked.sort((x, y) => {
    const ax = x.r === null ? -1 : Math.abs(x.r);
    const ay = y.r === null ? -1 : Math.abs(y.r);
    return ay - ax;
  });
  return ranked;
}

/**
 * Min-max normalize a series to 0..100 so heterogeneous units (ms, %, bytes/s,
 * mCPU…) can share one overlay axis. A flat series maps to a constant 50.
 */
export function normalizeForOverlay(points: TimePoint[]): TimePoint[] {
  if (points.length === 0) return [];
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const [, v] of points) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min;
  if (span <= 0) return points.map(([ts]) => [ts, 50]);
  return points.map(([ts, v]) => [ts, Math.round(((v - min) / span) * 1000) / 10]);
}

/**
 * Bucket log timestamps into counts per step — the Logs "volume" / "error-log
 * rate" time-series. `minSeverity` filters to error-level logs when provided.
 */
export function logCountsSeries(
  logs: { timestamp: string | null; severityNumber: number }[],
  stepMs: number,
  minSeverity?: number,
): TimePoint[] {
  const counts = new Map<number, number>();
  for (const log of logs) {
    if (!log.timestamp) continue;
    if (minSeverity !== undefined && log.severityNumber < minSeverity) continue;
    const ms = new Date(log.timestamp).getTime();
    if (!Number.isFinite(ms)) continue;
    const bucket = bucketStart(ms, stepMs);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => a[0] - b[0]);
}

/** Strength label bucket from |r| — used for colour + wording in the UI. */
export function strengthOf(
  r: number | null,
): "strong" | "moderate" | "weak" | "none" {
  if (r === null) return "none";
  const abs = Math.abs(r);
  if (abs >= 0.7) return "strong";
  if (abs >= 0.4) return "moderate";
  if (abs >= 0.2) return "weak";
  return "none";
}
