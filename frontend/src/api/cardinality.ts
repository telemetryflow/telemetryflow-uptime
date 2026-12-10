/**
 * Cardinality Explorer API client (Wave 3 — read-only).
 *
 * Endpoint constants + typed client + a `config.useMock` branch that returns
 * realistic profiles / usage / recommendations so the UI renders end-to-end
 * before the backend `/api/v2/cardinality` surface has data.
 *
 * Backend contract (NestJS, camelCase DTOs — mirrored 1:1 below):
 *  - GET /api/v2/cardinality/overview?from&to                  → CardinalityOverview
 *  - GET /api/v2/cardinality/profiles?from&to&limit&…          → { data: CardinalityProfile[], meta }
 *  - GET /api/v2/cardinality/usage?from&to&limit&…             → { data: FilterUsage[], meta }
 *  - GET /api/v2/cardinality/recommendations?from&to&capability → CardinalityRecommendation[]
 *  - GET /api/v2/cardinality/columns/:table/:column?from&to    → CardinalityColumnDetail
 *
 * The backend accepts ISO-8601 window bounds (class-validator `@IsDateString`),
 * so all `from`/`to` params are sent as `Date.toISOString()`.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const CARDINALITY_ENDPOINTS = {
  OVERVIEW: "/api/v2/cardinality/overview",
  PROFILES: "/api/v2/cardinality/profiles",
  USAGE: "/api/v2/cardinality/usage",
  RECOMMENDATIONS: "/api/v2/cardinality/recommendations",
  CHANGES: "/api/v2/cardinality/recommendations/changes",
  APPROVE: "/api/v2/cardinality/recommendations/approve",
  REJECT: "/api/v2/cardinality/recommendations/reject",
  COLUMN: (table: string, column: string) =>
    `/api/v2/cardinality/columns/${encodeURIComponent(table)}/${encodeURIComponent(column)}`,
} as const;

// ── Types (mirror the NestJS Cardinality.response.ts DTOs exactly) ─────────────
export interface CardinalityOverview {
  trackedColumns: number;
  tablesTracked: number;
  capabilitiesTracked: number;
  t1Count: number;
  t2Count: number;
  t3Count: number;
  t4Count: number;
  t5Count: number;
  topGrowerColumn: string;
  topGrowerTable: string;
  topGrowerGrowthPct: number;
}

export interface CardinalityProfile {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  module: string;
  tier: string;
  status: string;
  uniqEstimate: number;
  growthPct7d: number;
  nonNullRatio: number;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
  lastProfiledAt: string;
}

export interface FilterUsage {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
  intervalStart: string;
}

export type CardinalityDecisionStatus =
  | "none"
  | "proposed"
  | "approved"
  | "rejected"
  | "applied"
  | "rolled_back";

export interface CardinalityCostEstimate {
  indexBytesBefore: number;
  indexBytesAfter: number;
  storageDeltaBytes: number;
  storageDeltaPct: number;
  monthlyCostDeltaUsd: number;
  scanReductionPct: number;
  direction: "increase" | "decrease" | "neutral";
  isEstimate: boolean;
}

export interface CardinalityRecommendation {
  tableName: string;
  columnName: string;
  collectorCapability: string;
  currentTier: string;
  recommendedTier: string;
  reason: string;
  priority: string;
  uniqEstimate: number;
  growthPct7d: number;
  filterQueryCount: number;
  // Wave 4 enrichment
  costEstimate?: CardinalityCostEstimate | null;
  sustained?: boolean;
  hysteresisReason?: string;
  decisionStatus?: CardinalityDecisionStatus;
  decisionId?: string | null;
}

/** One audited tier-change decision (cardinality_changes). */
export interface CardinalityChange {
  id: string;
  organizationId: string;
  catalogColumnId: string | null;
  tableName: string;
  columnName: string;
  beforeTier: string | null;
  afterTier: string | null;
  costEstimate: CardinalityCostEstimate | null;
  status: CardinalityDecisionStatus;
  approvedBy: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Body for approve/reject. */
export interface CardinalityDecisionInput {
  tableName: string;
  columnName: string;
  from?: Date;
  to?: Date;
}

export interface ProfileSample {
  ts: string;
  tsMs: number;
  uniqEstimate: number;
  growthPct7d: number;
  nonNullRatio: number;
  tier: string;
}

export interface UsageSample {
  intervalStart: string;
  intervalStartMs: number;
  filterQueryCount: number;
  avgSelectivityEst: number;
  p95ScanRows: number;
}

export interface CardinalityColumnDetail {
  tableName: string;
  columnName: string;
  signalType: string;
  collectorCapability: string;
  module: string;
  tier: string;
  status: string;
  latest: CardinalityProfile | null;
  recommendation: CardinalityRecommendation | null;
  profileHistory: ProfileSample[];
  usageHistory: UsageSample[];
}

export interface CardinalityListQuery {
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
  search?: string;
  capability?: string;
  signal?: string;
  tier?: string;
  table?: string;
}

export interface ListMeta {
  total: number;
  page: number;
  limit: number;
}

// ── Mock data ──────────────────────────────────────────────────────────────────
const MOCK_TABLES = [
  { table: "logs", signal: "logs", capability: "otlp_logs", module: "telemetry" },
  { table: "traces", signal: "traces", capability: "otlp_traces", module: "telemetry" },
  { table: "metrics", signal: "metrics", capability: "otlp_metrics", module: "telemetry" },
  { table: "kubernetes_metrics", signal: "kubernetes", capability: "kubernetes", module: "monitoring" },
  { table: "qan_metrics", signal: "db", capability: "db_monitoring", module: "db-monitoring" },
  { table: "db_kafka_metrics", signal: "queue", capability: "queue", module: "queue-monitoring" },
];
const MOCK_COLUMNS = ["organization_id", "level", "service_name", "user_id", "request_id", "namespace", "pod_name", "query_digest", "topic", "trace_id"];
const TIERS = ["T1", "T2", "T3", "T4", "T5"];

function seededRand(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x / 0x7fffffff;
  };
}

function buildMockProfiles(): CardinalityProfile[] {
  const rnd = seededRand(42);
  const rows: CardinalityProfile[] = [];
  for (const t of MOCK_TABLES) {
    const colCount = 4 + Math.floor(rnd() * 4);
    for (let i = 0; i < colCount; i += 1) {
      const column = MOCK_COLUMNS[Math.floor(rnd() * MOCK_COLUMNS.length)] + (i > 4 ? `_${i}` : "");
      const uniq = Math.floor(rnd() * 500000);
      const tier = TIERS[Math.floor(rnd() * TIERS.length)];
      rows.push({
        tableName: t.table,
        columnName: column,
        signalType: t.signal,
        collectorCapability: t.capability,
        module: t.module,
        tier,
        status: rnd() > 0.7 ? "moving" : "stable",
        uniqEstimate: uniq,
        growthPct7d: Number((rnd() * 400 - 20).toFixed(1)),
        nonNullRatio: Number((0.5 + rnd() * 0.5).toFixed(2)),
        filterQueryCount: Math.floor(rnd() * 60),
        avgSelectivityEst: Number((rnd() * 0.3).toFixed(3)),
        p95ScanRows: Math.floor(rnd() * 2_000_000),
        lastProfiledAt: new Date(Date.now() - Math.floor(rnd() * 6 * 3600_000))
          .toISOString()
          .replace("T", " ")
          .slice(0, 19),
      });
    }
  }
  return rows;
}

let _mockProfiles: CardinalityProfile[] | null = null;
function mockProfiles(): CardinalityProfile[] {
  if (!_mockProfiles) _mockProfiles = buildMockProfiles();
  return _mockProfiles;
}

function overviewFromProfiles(rows: CardinalityProfile[]): CardinalityOverview {
  const tables = new Set(rows.map((r) => r.tableName));
  const caps = new Set(rows.map((r) => r.collectorCapability));
  const count = (tier: string) => rows.filter((r) => r.tier === tier).length;
  const top = [...rows].sort((a, b) => b.growthPct7d - a.growthPct7d)[0];
  return {
    trackedColumns: rows.length,
    tablesTracked: tables.size,
    capabilitiesTracked: caps.size,
    t1Count: count("T1"),
    t2Count: count("T2"),
    t3Count: count("T3"),
    t4Count: count("T4"),
    t5Count: count("T5"),
    topGrowerColumn: top?.columnName ?? "",
    topGrowerTable: top?.tableName ?? "",
    topGrowerGrowthPct: top?.growthPct7d ?? 0,
  };
}

function mockRecommendations(rows: CardinalityProfile[]): CardinalityRecommendation[] {
  const recs: CardinalityRecommendation[] = [];
  for (const r of rows) {
    let recommendedTier = "";
    let reason = "";
    let priority = "low";
    if (r.growthPct7d >= 200 && r.uniqEstimate >= 100000) {
      recommendedTier = "T5";
      reason = `High-card column growing ${r.growthPct7d.toFixed(0)}% / 7d — review for sampling.`;
      priority = "high";
    } else if (r.uniqEstimate <= 1000 && r.filterQueryCount >= 10 && r.tier === "T4") {
      recommendedTier = "T2";
      reason = `Low-cardinality and frequently filtered — add a set() skip-index.`;
      priority = "high";
    } else if (r.uniqEstimate >= 100000 && r.filterQueryCount >= 10 && r.tier === "T4") {
      recommendedTier = "T3";
      reason = `High-cardinality but frequently filtered — derive a low-card facet + index.`;
      priority = "medium";
    } else if (r.filterQueryCount === 0 && (r.tier === "T2" || r.tier === "T3")) {
      recommendedTier = "T4";
      reason = `Indexed but not filtered — demote to payload to reclaim index cost.`;
      priority = "medium";
    }
    if (recommendedTier && recommendedTier !== r.tier) {
      const key = `${r.tableName}\u0000${r.columnName}`;
      const decision = _mockDecisions.get(key);
      recs.push({
        tableName: r.tableName,
        columnName: r.columnName,
        collectorCapability: r.collectorCapability,
        currentTier: r.tier,
        recommendedTier,
        reason,
        priority,
        uniqEstimate: r.uniqEstimate,
        growthPct7d: r.growthPct7d,
        filterQueryCount: r.filterQueryCount,
        costEstimate: mockCost(r.tier, recommendedTier, r.uniqEstimate, r.avgSelectivityEst),
        sustained: r.filterQueryCount % 5 !== 0, // deterministic mix of sustained/pending
        hysteresisReason:
          r.filterQueryCount % 5 !== 0
            ? "Sustained over 5 samples (CV 0.12)."
            : "Only 2 sample(s) — need 3 to confirm.",
        decisionStatus: decision?.status ?? "none",
        decisionId: decision?.id ?? null,
      });
    }
  }
  return recs;
}

const TIER_BYTES: Record<string, number> = { T1: 2, T2: 8, T3: 12, T4: 0, T5: 1 };
function mockCost(
  current: string,
  recommended: string,
  uniq: number,
  selectivity: number,
): CardinalityCostEstimate {
  const before = (TIER_BYTES[current] ?? 0) * uniq + (current === "T3" ? 51200 : 0);
  const after = (TIER_BYTES[recommended] ?? 0) * uniq + (recommended === "T3" ? 51200 : 0);
  const delta = after - before;
  const indexed = (t: string) => t === "T1" || t === "T2" || t === "T3";
  const addsIndex = indexed(recommended) && !indexed(current);
  const removesIndex = indexed(current) && !indexed(recommended);
  const scan = addsIndex
    ? Math.min((1 - selectivity) * 80, 95)
    : removesIndex
      ? -Math.min((1 - selectivity) * 80, 95)
      : 0;
  return {
    indexBytesBefore: Math.round(before),
    indexBytesAfter: Math.round(after),
    storageDeltaBytes: Math.round(delta),
    storageDeltaPct: before > 0 ? Math.round((delta / before) * 10000) / 100 : after > 0 ? 100 : 0,
    monthlyCostDeltaUsd: Math.round((delta / 1e9) * 0.023 * 100) / 100,
    scanReductionPct: Math.round(scan * 100) / 100,
    direction: delta > 0 ? "increase" : delta < 0 ? "decrease" : "neutral",
    isEstimate: true,
  };
}

// In-mock decision store so approve/reject reflect in recommendations + changes.
const _mockDecisions = new Map<string, { id: string; status: CardinalityDecisionStatus }>();
const _mockChanges: CardinalityChange[] = [];

function recordMockDecision(
  input: CardinalityDecisionInput,
  status: "approved" | "rejected",
): CardinalityChange {
  const rec = mockRecommendations(mockProfiles()).find(
    (r) => r.tableName === input.tableName && r.columnName === input.columnName,
  );
  const id = `mock-${_mockChanges.length + 1}`;
  const now = new Date().toISOString();
  const change: CardinalityChange = {
    id,
    organizationId: "mock-org",
    catalogColumnId: null,
    tableName: input.tableName,
    columnName: input.columnName,
    beforeTier: rec?.currentTier ?? null,
    afterTier: rec?.recommendedTier ?? null,
    costEstimate: rec?.costEstimate ?? null,
    status,
    approvedBy: "mock-user",
    appliedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  _mockChanges.unshift(change);
  _mockDecisions.set(`${input.tableName}\u0000${input.columnName}`, { id, status });
  return change;
}

function appendWindow(params: URLSearchParams, q: CardinalityListQuery): void {
  if (q.from) params.append("from", q.from.toISOString());
  if (q.to) params.append("to", q.to.toISOString());
}

function matches(r: CardinalityProfile | FilterUsage, q: CardinalityListQuery): boolean {
  if (q.capability && r.collectorCapability !== q.capability) return false;
  if (q.signal && r.signalType !== q.signal) return false;
  if (q.table && r.tableName !== q.table) return false;
  if ("tier" in r && q.tier && (r as CardinalityProfile).tier !== q.tier) return false;
  if (q.search) {
    const hay = `${r.tableName} ${r.columnName}`.toLowerCase();
    if (!hay.includes(q.search.toLowerCase())) return false;
  }
  return true;
}

// ── Client ─────────────────────────────────────────────────────────────────────
export const cardinalityApi = {
  async getOverview(from?: Date, to?: Date): Promise<CardinalityOverview> {
    if (config.useMock) return overviewFromProfiles(mockProfiles());
    const defaults: CardinalityOverview = {
      trackedColumns: 0,
      tablesTracked: 0,
      capabilitiesTracked: 0,
      t1Count: 0,
      t2Count: 0,
      t3Count: 0,
      t4Count: 0,
      t5Count: 0,
      topGrowerColumn: "",
      topGrowerTable: "",
      topGrowerGrowthPct: 0,
    };
    try {
      const params = new URLSearchParams();
      appendWindow(params, { from, to });
      const qs = params.toString();
      const resp = await collectorClient.get<CardinalityOverview>(
        `${CARDINALITY_ENDPOINTS.OVERVIEW}${qs ? `?${qs}` : ""}`,
      );
      return { ...defaults, ...((resp.data ?? {}) as Partial<CardinalityOverview>) };
    } catch {
      return defaults;
    }
  },

  async getProfiles(query: CardinalityListQuery = {}): Promise<{ data: CardinalityProfile[]; meta: ListMeta }> {
    if (config.useMock) {
      const filtered = mockProfiles()
        .filter((r) => matches(r, query))
        .sort((a, b) => b.uniqEstimate - a.uniqEstimate);
      const limit = query.limit ?? 100;
      const offset = query.offset ?? 0;
      return {
        data: filtered.slice(offset, offset + limit),
        meta: { total: filtered.length, page: Math.floor(offset / limit) + 1, limit },
      };
    }
    try {
      const params = new URLSearchParams();
      appendWindow(params, query);
      if (query.limit) params.append("limit", String(query.limit));
      if (query.offset) params.append("offset", String(query.offset));
      if (query.search) params.append("search", query.search);
      if (query.capability) params.append("capability", query.capability);
      if (query.signal) params.append("signal", query.signal);
      if (query.tier) params.append("tier", query.tier);
      if (query.table) params.append("table", query.table);
      const qs = params.toString();
      const resp = await collectorClient.get<CardinalityProfile[]>(
        `${CARDINALITY_ENDPOINTS.PROFILES}${qs ? `?${qs}` : ""}`,
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        page: 1,
        limit: query.limit ?? 100,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, page: 1, limit: query.limit ?? 100 } };
    }
  },

  async getUsage(query: CardinalityListQuery = {}): Promise<{ data: FilterUsage[]; meta: ListMeta }> {
    if (config.useMock) {
      const usage: FilterUsage[] = mockProfiles().map((r) => ({
        tableName: r.tableName,
        columnName: r.columnName,
        signalType: r.signalType,
        collectorCapability: r.collectorCapability,
        filterQueryCount: r.filterQueryCount,
        avgSelectivityEst: r.avgSelectivityEst,
        p95ScanRows: r.p95ScanRows,
        intervalStart: r.lastProfiledAt,
      }));
      const filtered = usage
        .filter((r) => matches(r, query))
        .sort((a, b) => b.filterQueryCount - a.filterQueryCount);
      const limit = query.limit ?? 100;
      const offset = query.offset ?? 0;
      return {
        data: filtered.slice(offset, offset + limit),
        meta: { total: filtered.length, page: Math.floor(offset / limit) + 1, limit },
      };
    }
    try {
      const params = new URLSearchParams();
      appendWindow(params, query);
      if (query.limit) params.append("limit", String(query.limit));
      if (query.offset) params.append("offset", String(query.offset));
      if (query.search) params.append("search", query.search);
      if (query.capability) params.append("capability", query.capability);
      if (query.signal) params.append("signal", query.signal);
      if (query.table) params.append("table", query.table);
      const qs = params.toString();
      const resp = await collectorClient.get<FilterUsage[]>(
        `${CARDINALITY_ENDPOINTS.USAGE}${qs ? `?${qs}` : ""}`,
      );
      const data = Array.isArray(resp?.data) ? resp.data : [];
      const meta = (resp as { meta?: ListMeta })?.meta ?? {
        total: data.length,
        page: 1,
        limit: query.limit ?? 100,
      };
      return { data, meta };
    } catch {
      return { data: [], meta: { total: 0, page: 1, limit: query.limit ?? 100 } };
    }
  },

  async getRecommendations(from?: Date, to?: Date, capability?: string): Promise<CardinalityRecommendation[]> {
    if (config.useMock) {
      const recs = mockRecommendations(mockProfiles());
      return capability ? recs.filter((r) => r.collectorCapability === capability) : recs;
    }
    try {
      const params = new URLSearchParams();
      appendWindow(params, { from, to });
      if (capability) params.append("capability", capability);
      const qs = params.toString();
      const resp = await collectorClient.get<CardinalityRecommendation[]>(
        `${CARDINALITY_ENDPOINTS.RECOMMENDATIONS}${qs ? `?${qs}` : ""}`,
      );
      return Array.isArray(resp?.data) ? resp.data : [];
    } catch {
      return [];
    }
  },

  async getChanges(status?: string, limit = 200): Promise<CardinalityChange[]> {
    if (config.useMock) {
      return status ? _mockChanges.filter((c) => c.status === status) : [..._mockChanges];
    }
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      params.append("limit", String(limit));
      const qs = params.toString();
      const resp = await collectorClient.get<CardinalityChange[]>(
        `${CARDINALITY_ENDPOINTS.CHANGES}${qs ? `?${qs}` : ""}`,
      );
      return Array.isArray(resp?.data) ? resp.data : [];
    } catch {
      return [];
    }
  },

  async approveRecommendation(input: CardinalityDecisionInput): Promise<CardinalityChange | null> {
    if (config.useMock) return recordMockDecision(input, "approved");
    const resp = await collectorClient.post<CardinalityChange>(CARDINALITY_ENDPOINTS.APPROVE, {
      tableName: input.tableName,
      columnName: input.columnName,
      from: input.from?.toISOString(),
      to: input.to?.toISOString(),
    });
    return (resp?.data as CardinalityChange) ?? null;
  },

  async rejectRecommendation(input: CardinalityDecisionInput): Promise<CardinalityChange | null> {
    if (config.useMock) return recordMockDecision(input, "rejected");
    const resp = await collectorClient.post<CardinalityChange>(CARDINALITY_ENDPOINTS.REJECT, {
      tableName: input.tableName,
      columnName: input.columnName,
      from: input.from?.toISOString(),
      to: input.to?.toISOString(),
    });
    return (resp?.data as CardinalityChange) ?? null;
  },

  async getColumnDetail(table: string, column: string, from?: Date, to?: Date): Promise<CardinalityColumnDetail | null> {
    if (config.useMock) {
      const latest = mockProfiles().find((r) => r.tableName === table && r.columnName === column) ?? null;
      if (!latest) return null;
      const history: ProfileSample[] = Array.from({ length: 12 }).map((_, i) => ({
        ts: new Date(Date.now() - (11 - i) * 3600_000).toISOString().replace("T", " ").slice(0, 19),
        tsMs: Date.now() - (11 - i) * 3600_000,
        uniqEstimate: Math.round(latest.uniqEstimate * (0.7 + i * 0.03)),
        growthPct7d: latest.growthPct7d,
        nonNullRatio: latest.nonNullRatio,
        tier: latest.tier,
      }));
      return {
        tableName: table,
        columnName: column,
        signalType: latest.signalType,
        collectorCapability: latest.collectorCapability,
        module: latest.module,
        tier: latest.tier,
        status: latest.status,
        latest,
        recommendation: mockRecommendations([latest])[0] ?? null,
        profileHistory: history,
        usageHistory: history.map((h) => ({
          intervalStart: h.ts,
          intervalStartMs: h.tsMs,
          filterQueryCount: latest.filterQueryCount,
          avgSelectivityEst: latest.avgSelectivityEst,
          p95ScanRows: latest.p95ScanRows,
        })),
      };
    }
    try {
      const params = new URLSearchParams();
      appendWindow(params, { from, to });
      const qs = params.toString();
      const resp = await collectorClient.get<CardinalityColumnDetail>(
        `${CARDINALITY_ENDPOINTS.COLUMN(table, column)}${qs ? `?${qs}` : ""}`,
      );
      return (resp?.data as CardinalityColumnDetail) ?? null;
    } catch {
      return null;
    }
  },
};

export default cardinalityApi;
