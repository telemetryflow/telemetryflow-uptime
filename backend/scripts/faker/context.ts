/**
 * Deterministic shared context for all faker generators.
 *
 * Every generator is a PURE function of (context) → rows: no I/O, no
 * Math.random(), no Date.now(). All randomness flows through the seeded
 * mulberry32 RNG or the seeded faker instance, so identical contexts
 * produce byte-identical rows — the property the unit tests assert.
 */
export interface IncidentWindow {
  /** Service the outage/degradation is anchored on. */
  service: string;
  from: number;
  to: number;
  severity: "minor" | "major" | "critical";
}

export interface FakerContext {
  orgId: string;
  /** Window start (ms epoch). */
  from: number;
  /** Window end (ms epoch). */
  now: number;
  hours: number;
  buckets: number;
  seed: number;
  /** Deterministic uniform [0,1). */
  rng: () => number;
  incidents: IncidentWindow[];
  /** Shared fleet — same host names appear in vms, metrics and logs. */
  hosts: string[];
  /** Shared service list — same services in logs, traces, incidents. */
  services: string[];
}

export const SERVICES = [
  "telemetryflow-platform",
  "api-gateway",
  "auth-service",
  "query-service",
  "ingest-collector",
  "notification-worker",
  "billing-api",
  "search-indexer",
] as const;

export const VM_HOSTS = Array.from(
  { length: 12 },
  (_, i) => `prod-vm-${String(i + 1).padStart(3, "0")}`,
);

/** Incident impact multipliers by severity. */
export const SEVERITY_IMPACT: Record<
  IncidentWindow["severity"],
  { errorRate: number; latency: number; cpuBoost: number }
> = {
  minor: { errorRate: 4, latency: 2, cpuBoost: 12 },
  major: { errorRate: 10, latency: 4, cpuBoost: 28 },
  critical: { errorRate: 20, latency: 8, cpuBoost: 45 },
};

/* ── RNG primitives ─────────────────────────────────────────────────── */

/** mulberry32 — small, fast, seedable PRNG. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** Weighted pick — weights must be positive, need not sum to 1. */
export function weighted<T>(
  rng: () => number,
  items: readonly T[],
  weights: readonly number[],
): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

/** Standard-normal draw via Box-Muller (deterministic from rng). */
export function gauss(rng: () => number, mu: number, sigma: number): number {
  const u1 = Math.max(rng(), 1e-9);
  const u2 = rng();
  return (
    mu + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  );
}

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

/* ── Deterministic id/address primitives (no external deps) ─────────── */

/** RFC-4122 v4 UUID drawn from the seeded RNG. */
export function uuid(rng: () => number): string {
  const h = () => Math.floor(rng() * 0x10000).toString(16).padStart(4, "0");
  const s = [h(), h(), h(), h(), h(), h(), h(), h()].join("");
  const variant = ((parseInt(s[16], 16) & 0x3) | 0x8).toString(16);
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-${variant}${s.slice(17, 20)}-${s.slice(20, 32)}`;
}

/** Lowercase hex string of exactly `len` chars. */
export function hexString(rng: () => number, len: number): string {
  let out = "";
  while (out.length < len) out += Math.floor(rng() * 0x100000000).toString(16).padStart(8, "0");
  return out.slice(0, len);
}

/** Public-ish IPv4 from the seeded RNG. */
export function ipv4(rng: () => number): string {
  return `${1 + Math.floor(rng() * 222)}.${Math.floor(rng() * 256)}.${Math.floor(rng() * 256)}.${1 + Math.floor(rng() * 253)}`;
}

/** Lowercase alphanumeric string of exactly `len` chars. */
export function alphanumeric(rng: () => number, len: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(rng() * chars.length)];
  return out;
}

export const randInt = (
  rng: () => number,
  min: number,
  max: number,
): number => min + Math.floor(rng() * (max - min + 1));

export const randFloat = (
  rng: () => number,
  min: number,
  max: number,
): number => min + rng() * (max - min);

/** ClickHouse DateTime64-friendly ISO without trailing Z. */
export function iso(ms: number): string {
  return new Date(ms).toISOString().replace("Z", "");
}

/* ── Realism curves ─────────────────────────────────────────────────── */

/**
 * Diurnal traffic factor for a timestamp (local hours): ~0.13 at night,
 * ramps from 06:00, ~1.2 midday (small lunch dip), falls after 20:00.
 * Always within [0.1, 1.5].
 */
export function trafficFactor(ts: number): number {
  const d = new Date(ts);
  const h = d.getHours() + d.getMinutes() / 60;
  let factor: number;
  if (h >= 6 && h <= 20) {
    const day = Math.sin(Math.PI * (h - 6) / 14); // 0 → 1 → 0 across the day
    factor = 0.15 + 1.2 * Math.pow(day, 1.2);
    factor *= 1 - 0.15 * Math.exp(-Math.pow(h - 12.5, 2) / 0.8); // lunch dip
  } else {
    factor = 0.13;
  }
  return clamp(factor, 0.1, 1.5);
}

/**
 * Sample a timestamp within [from, now) whose density follows the diurnal
 * curve (rejection sampling — bounded loop, falls back to uniform).
 */
export function trafficWeightedTimestamp(
  rng: () => number,
  from: number,
  now: number,
): number {
  const span = now - from;
  for (let i = 0; i < 40; i++) {
    const ts = from + Math.floor(rng() * span);
    if (rng() < trafficFactor(ts) / 1.5) return ts;
  }
  return from + Math.floor(rng() * span);
}

/* ── Incidents ──────────────────────────────────────────────────────── */

/** The active incident affecting `service` at `ts`, or null. */
export function incidentAt(
  incidents: IncidentWindow[],
  service: string,
  ts: number,
): IncidentWindow | null {
  return (
    incidents.find(
      (i) => i.service === service && ts >= i.from && ts < i.to,
    ) ?? null
  );
}

/** Any active incident at ts (for fleet-wide signals like audit failures). */
export function anyIncidentAt(
  incidents: IncidentWindow[],
  ts: number,
): IncidentWindow | null {
  return (
    incidents.find((i) => ts >= i.from && ts < i.to) ?? null
  );
}

/**
 * Generate 0–2 incident windows inside [from, now), anchored on services
 * that actually appear in traces/logs. Windows are 5–40 minutes, sorted,
 * non-overlapping on the same service.
 */
export function generateIncidents(
  rng: () => number,
  from: number,
  now: number,
  services: readonly string[],
  maxIncidents = 2,
): IncidentWindow[] {
  const count = Math.min(
    maxIncidents,
    weighted(rng, [0, 1, 2], [0.25, 0.5, 0.25]),
  );
  const out: IncidentWindow[] = [];
  const span = now - from;
  for (let i = 0; i < count; i++) {
    const duration = randInt(rng, 5, 40) * 60_000;
    const start = from + Math.floor(rng() * Math.max(1, span - duration));
    out.push({
      service: pick(rng, services),
      from: start,
      to: Math.min(start + duration, now),
      severity: weighted(rng, ["minor", "major", "critical"] as const, [0.5, 0.35, 0.15]),
    });
  }
  return out.sort((a, b) => a.from - b.from);
}

/* ── Context factory ────────────────────────────────────────────────── */

export function makeContext(opts: {
  orgId: string;
  from: number;
  now: number;
  seed?: number;
  hours?: number;
  buckets?: number;
}): FakerContext {
  const seed = opts.seed ?? 20260814;
  const hours = opts.hours ?? (opts.now - opts.from) / 3_600_000;
  const buckets = opts.buckets ?? Math.min(Math.max(20, Math.round(hours * 60)), 720);
  const rng = makeRng(seed);
  const services = [...SERVICES];
  return {
    orgId: opts.orgId,
    from: opts.from,
    now: opts.now,
    hours,
    buckets,
    seed,
    rng,
    incidents: generateIncidents(rng, opts.from, opts.now, services),
    hosts: [...VM_HOSTS],
    services,
  };
}
