/**
 * AI Observability — LLM Metrics Dashboard read repository.
 *
 * Computes the aggregate metrics panels over ClickHouse `llm_traces` /
 * `llm_spans` (+ `llm_eval_scores`) and the PostgreSQL `aiobs_annotations`
 * table, and bridges to the Cardinality module for the attribute cost-driver
 * panel.
 *
 * ClickHouse discipline (backend/CLAUDE.md):
 *   - Fully `${database}.`-prefixed table refs (getDatabase(), no hardcoded name).
 *   - Datetime bounds wrapped `parseDateTime64BestEffort({p:String}, 3)`.
 *   - ALL filter values bound via `query_params` (no string interpolation). The
 *     ONLY interpolated value is the bucket width, a validated integer clamped to
 *     [10, 86400] — never a raw client string.
 *   - Epoch-ms buckets use `toUnixTimestamp(toStartOfInterval(...)) * 1000` — a
 *     `DateTime` bucket must NOT be wrapped in `toUnixTimestamp64Milli`.
 *   - Every query org-scoped from the resolved JWT context.
 */
import { Injectable, Logger, Inject } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  CARDINALITY_READ_REPOSITORY,
  type ICardinalityReadRepository,
} from "@/modules/cardinality/domain/repositories/ICardinalityReadRepository";
import type {
  IAiObsMetricsRepository,
  MetricsWindow,
  AiObsTimeseriesBucket,
  AiObsModelBreakdown,
  ModelUsage,
  AiObsTokenDetails,
  AiObsAnnotationScores,
  AnnotationScoreGroup,
  AiObsAttributeCardinality,
  AttributeCardinality,
  AiObsAnomalies,
  ModelAnomaly,
} from "../../domain/repositories/IAiObsMetricsRepository";

type Row = Record<string, unknown>;

const MIN_INTERVAL_SEC = 10;
const MAX_INTERVAL_SEC = 86_400;
const ANOMALY_Z_THRESHOLD = 2;
const ANOMALY_PCT_THRESHOLD = 50;
const MIN_ANOMALY_SAMPLES = 3;

/** LLM-span dimensions we always surface in the cardinality cost-driver panel. */
const KNOWN_LLM_SPAN_DIMENSIONS = [
  "model_id",
  "provider_type",
  "span_kind",
  "user_id",
  "session_id",
  "trace_id",
  "name",
  "status_code",
] as const;

/** ClickHouse DateTime64(3)-compatible UTC string from a Date. */
function toChTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

/** Clamp an arbitrary interval to a safe integer bucket width in seconds. */
function safeInterval(intervalSec: number): number {
  const n = Math.floor(Number(intervalSec));
  if (!Number.isFinite(n)) return 3600;
  return Math.min(Math.max(n, MIN_INTERVAL_SEC), MAX_INTERVAL_SEC);
}

@Injectable()
export class AiObsMetricsCHRepository implements IAiObsMetricsRepository {
  private readonly logger = new Logger(AiObsMetricsCHRepository.name);

  constructor(
    private readonly clickhouse: ClickHouseService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly cardinality: ICardinalityReadRepository,
  ) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  private get db(): string {
    return this.clickhouse.getDatabase();
  }

  // ---------------------------------------------------------------------------
  // Panels 1,2,3,6,9-12 — timeseries
  // ---------------------------------------------------------------------------

  async getTimeseries(window: MetricsWindow): Promise<AiObsTimeseriesBucket[]> {
    const interval = safeInterval(window.intervalSec);
    const agentSlug = (window.agentSlug ?? "").trim();
    const params: Record<string, string> = {
      orgId: window.organizationId,
      fromTime: toChTs(window.from),
      toTime: toChTs(window.to),
    };
    // Optional per-agent scoping — filter on the `agent_slug` attribution column
    // only when a slug is provided (parameter-bound; never string-interpolated).
    let agentFilter = "";
    if (agentSlug) {
      params.agentSlug = agentSlug;
      agentFilter = "        AND agent_slug = {agentSlug:String}\n";
    }

    // Traces + trace-latency percentiles (panels 1 + 2) from llm_traces.
    const traceQuery = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${interval} SECOND)) * 1000 AS ts,
        count()                        AS traceCount,
        quantile(0.50)(latency_ms)     AS p50,
        quantile(0.90)(latency_ms)     AS p90,
        quantile(0.95)(latency_ms)     AS p95,
        quantile(0.99)(latency_ms)     AS p99
      FROM ${this.db}.llm_traces
      WHERE organization_id = {orgId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
${agentFilter}      GROUP BY ts
      ORDER BY ts ASC
    `;

    // Cost, tokens, span/tool activity (panels 3,6,9-12) from llm_spans.
    const spanQuery = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${interval} SECOND)) * 1000 AS ts,
        sum(cost_estimate)                                             AS costUsd,
        sum(prompt_tokens)                                            AS promptTokens,
        sum(completion_tokens)                                        AS completionTokens,
        countIf(span_kind = 'LLM')                                    AS llmSpanCount,
        countIf(span_kind = 'LLM' AND status_code = 'error')          AS llmErrorCount,
        countIf(span_kind = 'TOOL')                                   AS toolSpanCount,
        countIf(span_kind = 'TOOL' AND status_code = 'error')         AS toolErrorCount
      FROM ${this.db}.llm_spans
      WHERE organization_id = {orgId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
${agentFilter}      GROUP BY ts
      ORDER BY ts ASC
    `;

    const [traceRes, spanRes] = await Promise.all([
      this.client.query({ query: traceQuery, query_params: params, format: "JSONEachRow" }),
      this.client.query({ query: spanQuery, query_params: params, format: "JSONEachRow" }),
    ]);

    const traceRows = await traceRes.json<Row>();
    const spanRows = await spanRes.json<Row>();

    const byTs = new Map<number, AiObsTimeseriesBucket>();
    const ensure = (ts: number): AiObsTimeseriesBucket => {
      let b = byTs.get(ts);
      if (!b) {
        b = {
          ts,
          traceCount: 0,
          latencyP50: 0,
          latencyP90: 0,
          latencyP95: 0,
          latencyP99: 0,
          costUsd: 0,
          promptTokens: 0,
          completionTokens: 0,
          llmSpanCount: 0,
          llmErrorCount: 0,
          toolSpanCount: 0,
          toolErrorCount: 0,
        };
        byTs.set(ts, b);
      }
      return b;
    };

    for (const r of traceRows) {
      const b = ensure(Number(r.ts ?? 0));
      b.traceCount = Number(r.traceCount ?? 0);
      b.latencyP50 = Number(r.p50 ?? 0);
      b.latencyP90 = Number(r.p90 ?? 0);
      b.latencyP95 = Number(r.p95 ?? 0);
      b.latencyP99 = Number(r.p99 ?? 0);
    }
    for (const r of spanRows) {
      const b = ensure(Number(r.ts ?? 0));
      b.costUsd = Number(r.costUsd ?? 0);
      b.promptTokens = Number(r.promptTokens ?? 0);
      b.completionTokens = Number(r.completionTokens ?? 0);
      b.llmSpanCount = Number(r.llmSpanCount ?? 0);
      b.llmErrorCount = Number(r.llmErrorCount ?? 0);
      b.toolSpanCount = Number(r.toolSpanCount ?? 0);
      b.toolErrorCount = Number(r.toolErrorCount ?? 0);
    }

    return Array.from(byTs.values()).sort((a, b) => a.ts - b.ts);
  }

  // ---------------------------------------------------------------------------
  // Panels 4 + 5 — top models by cost / tokens
  // ---------------------------------------------------------------------------

  async getModelBreakdown(
    organizationId: string,
    from: Date,
    to: Date,
    limit: number,
  ): Promise<AiObsModelBreakdown> {
    const query = `
      SELECT
        model_id                                   AS modelId,
        any(provider_type)                         AS provider,
        sum(cost_estimate)                         AS costUsd,
        sum(total_tokens)                          AS totalTokens,
        count()                                    AS spanCount
      FROM ${this.db}.llm_spans
      WHERE organization_id = {orgId:String}
        AND model_id != ''
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY model_id
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    const models: ModelUsage[] = rows.map((r) => ({
      modelId: String(r.modelId ?? ""),
      provider: String(r.provider ?? ""),
      costUsd: Number(r.costUsd ?? 0),
      totalTokens: Number(r.totalTokens ?? 0),
      spanCount: Number(r.spanCount ?? 0),
    }));
    const cap = Math.min(Math.max(Math.floor(Number(limit) || 10), 1), 100);
    const byCost = [...models].sort((a, b) => b.costUsd - a.costUsd).slice(0, cap);
    const byTokens = [...models]
      .sort((a, b) => b.totalTokens - a.totalTokens)
      .slice(0, cap);
    return { byCost, byTokens };
  }

  // ---------------------------------------------------------------------------
  // Panels 7 + 8 — prompt / completion token details
  // ---------------------------------------------------------------------------

  async getTokenDetails(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsTokenDetails> {
    const query = `
      SELECT
        sum(prompt_tokens)                 AS promptTotal,
        sum(prompt_cached_tokens)          AS promptCached,
        sum(prompt_audio_tokens)           AS promptAudio,
        sum(completion_tokens)             AS completionTotal,
        sum(completion_reasoning_tokens)   AS completionReasoning,
        sum(completion_audio_tokens)       AS completionAudio
      FROM ${this.db}.llm_spans
      WHERE organization_id = {orgId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const r = ((await result.json<Row>())[0] ?? {}) as Row;
    const promptTotal = Number(r.promptTotal ?? 0);
    const promptCached = Number(r.promptCached ?? 0);
    const promptAudio = Number(r.promptAudio ?? 0);
    const completionTotal = Number(r.completionTotal ?? 0);
    const completionReasoning = Number(r.completionReasoning ?? 0);
    const completionAudio = Number(r.completionAudio ?? 0);
    return {
      prompt: {
        total: promptTotal,
        cached: promptCached,
        audio: promptAudio,
        uncached: Math.max(promptTotal - promptCached - promptAudio, 0),
      },
      completion: {
        total: completionTotal,
        reasoning: completionReasoning,
        audio: completionAudio,
        text: Math.max(completionTotal - completionReasoning - completionAudio, 0),
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Panels 13,14,15 — annotation scores (+ automated eval scores)
  // ---------------------------------------------------------------------------

  async getAnnotationScores(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAnnotationScores> {
    const [annotations, evalScores] = await Promise.all([
      this.getPgAnnotations(organizationId, from, to),
      this.getEvalScoreGroups(organizationId, from, to),
    ]);

    // Map annotated trace_ids → session_id for the session-level panel (15).
    const traceIds = Array.from(
      new Set(
        annotations
          .filter((a) => a.traceId.length > 0)
          .map((a) => a.traceId),
      ),
    );
    const sessionByTrace = await this.getSessionByTrace(organizationId, traceIds);

    const trace = this.groupByLabel(
      annotations.filter((a) => a.targetType === "trace"),
    );
    const span = this.groupByLabel(
      annotations.filter((a) => a.targetType === "span"),
    );
    const session = this.groupByLabel(
      annotations.filter(
        (a) => (sessionByTrace.get(a.traceId) ?? "").length > 0,
      ),
    );

    return { span, trace, session, evalScores };
  }

  private async getPgAnnotations(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<
    Array<{ targetType: string; label: string; score: number; traceId: string }>
  > {
    const rows = (await this.dataSource.query(
      `SELECT target_type, COALESCE(label, '') AS label, score,
              COALESCE(trace_id, '') AS trace_id
       FROM aiobs_annotations
       WHERE organization_id = $1
         AND deleted_at IS NULL
         AND score IS NOT NULL
         AND created_at >= $2 AND created_at <= $3`,
      [organizationId, from, to],
    )) as Array<Row>;
    return rows.map((r) => ({
      targetType: String(r.target_type ?? "trace"),
      label: String(r.label ?? "") || "unlabeled",
      score: Number(r.score ?? 0),
      traceId: String(r.trace_id ?? ""),
    }));
  }

  private async getEvalScoreGroups(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AnnotationScoreGroup[]> {
    const query = `
      SELECT
        evaluator_name   AS name,
        avg(score)       AS avgScore,
        count()          AS count
      FROM ${this.db}.llm_eval_scores
      WHERE organization_id = {orgId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY evaluator_name
      ORDER BY count DESC
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    return rows.map((r) => ({
      name: String(r.name ?? ""),
      avgScore: Number(r.avgScore ?? 0),
      count: Number(r.count ?? 0),
    }));
  }

  /** trace_id → session_id for a bounded set of trace ids (org-scoped). */
  private async getSessionByTrace(
    organizationId: string,
    traceIds: string[],
  ): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (traceIds.length === 0) return map;
    const query = `
      SELECT trace_id, any(session_id) AS session_id
      FROM ${this.db}.llm_traces
      WHERE organization_id = {orgId:String}
        AND trace_id IN {traceIds:Array(String)}
      GROUP BY trace_id
    `;
    const result = await this.client.query({
      query,
      query_params: { orgId: organizationId, traceIds },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    for (const r of rows) {
      map.set(String(r.trace_id ?? ""), String(r.session_id ?? ""));
    }
    return map;
  }

  private groupByLabel(
    items: Array<{ label: string; score: number }>,
  ): AnnotationScoreGroup[] {
    const acc = new Map<string, { sum: number; count: number }>();
    for (const it of items) {
      const g = acc.get(it.label) ?? { sum: 0, count: 0 };
      g.sum += it.score;
      g.count += 1;
      acc.set(it.label, g);
    }
    return Array.from(acc.entries())
      .map(([name, g]) => ({
        name,
        avgScore: g.count > 0 ? g.sum / g.count : 0,
        count: g.count,
      }))
      .sort((a, b) => b.count - a.count);
  }

  // ---------------------------------------------------------------------------
  // Cardinality bridge — attribute cost drivers for llm_spans
  // ---------------------------------------------------------------------------

  async getAttributeCardinality(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAttributeCardinality> {
    // Reuse the Cardinality module's read repository (no duplicated SQL): pull
    // the latest profile + filter-usage rows scoped to the llm_spans table.
    const [profileRes, usageRes] = await Promise.all([
      this.cardinality.listProfiles({
        organizationId,
        from,
        to,
        limit: 200,
        offset: 0,
        table: "llm_spans",
      }),
      this.cardinality.listUsage({
        organizationId,
        from,
        to,
        limit: 200,
        offset: 0,
        table: "llm_spans",
      }),
    ]);

    const usageByColumn = new Map<string, { count: number; p95: number }>();
    for (const u of usageRes.items) {
      usageByColumn.set(u.columnName, {
        count: u.filterQueryCount,
        p95: u.p95ScanRows,
      });
    }
    const profileByColumn = new Map<string, (typeof profileRes.items)[number]>();
    for (const p of profileRes.items) profileByColumn.set(p.columnName, p);

    // Union of known dimensions + any profiled/used columns.
    const columns = new Set<string>(KNOWN_LLM_SPAN_DIMENSIONS);
    for (const p of profileRes.items) columns.add(p.columnName);
    for (const u of usageRes.items) columns.add(u.columnName);

    let hasProfileData = false;
    let totalUniqEstimate = 0;
    const attributes: AttributeCardinality[] = [];
    for (const columnName of columns) {
      const p = profileByColumn.get(columnName);
      const u = usageByColumn.get(columnName);
      const uniqEstimate = p ? p.uniqEstimate : 0;
      const p95 = u ? u.p95 : 0;
      const filterQueryCount = u ? u.count : 0;
      const profiled = Boolean(p);
      if (profiled) hasProfileData = true;
      totalUniqEstimate += uniqEstimate;
      const costDriverScore = uniqEstimate * Math.max(p95, 1);
      attributes.push({
        columnName,
        tier: p ? p.tier : "T4",
        uniqEstimate,
        growthPct7d: p ? p.growthPct7d : 0,
        filterQueryCount,
        p95ScanRows: p95,
        costDriverScore,
        costTier: this.costTier(uniqEstimate, filterQueryCount),
        profiled,
      });
    }

    attributes.sort((a, b) => b.costDriverScore - a.costDriverScore);
    return {
      tableName: "llm_spans",
      attributes,
      totalUniqEstimate,
      hasProfileData,
    };
  }

  private costTier(
    uniqEstimate: number,
    filterQueryCount: number,
  ): "high" | "medium" | "low" {
    if (uniqEstimate >= 10_000 || (uniqEstimate >= 1_000 && filterQueryCount > 0)) {
      return "high";
    }
    if (uniqEstimate >= 100) return "medium";
    return "low";
  }

  // ---------------------------------------------------------------------------
  // Anomaly signal — per-model cost/latency vs the prior equal window
  // ---------------------------------------------------------------------------

  async getAnomalies(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsAnomalies> {
    const windowMs = Math.max(to.getTime() - from.getTime(), 60_000);
    const priorTo = from;
    const priorFrom = new Date(from.getTime() - windowMs);
    // Bucket the window into ~24 slices for a per-bucket distribution.
    const intervalSec = safeInterval(Math.floor(windowMs / 1000 / 24) || 3600);

    const [current, prior] = await Promise.all([
      this.getModelBucketSeries(organizationId, from, to, intervalSec),
      this.getModelBucketSeries(organizationId, priorFrom, priorTo, intervalSec),
    ]);

    const models = new Set<string>([...current.keys(), ...prior.keys()]);
    const anomalies: ModelAnomaly[] = [];
    for (const modelId of models) {
      const cur = current.get(modelId);
      const pri = prior.get(modelId);
      for (const metric of ["cost", "latency"] as const) {
        const curVals = cur ? cur[metric] : [];
        const priVals = pri ? pri[metric] : [];
        const anomaly = this.evalAnomaly(modelId, metric, curVals, priVals);
        if (anomaly) anomalies.push(anomaly);
      }
    }
    anomalies.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
    return {
      anomalies,
      priorFrom: priorFrom.getTime(),
      priorTo: priorTo.getTime(),
    };
  }

  /** Per-model per-bucket mean cost + mean latency over a window. */
  private async getModelBucketSeries(
    organizationId: string,
    from: Date,
    to: Date,
    intervalSec: number,
  ): Promise<Map<string, { cost: number[]; latency: number[] }>> {
    const interval = safeInterval(intervalSec);
    const query = `
      SELECT
        model_id                                                           AS modelId,
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${interval} SECOND)) * 1000 AS ts,
        avg(cost_estimate)                                                 AS avgCost,
        avg(latency_ms)                                                    AS avgLatency
      FROM ${this.db}.llm_spans
      WHERE organization_id = {orgId:String}
        AND model_id != ''
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY model_id, ts
      ORDER BY ts ASC
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    const map = new Map<string, { cost: number[]; latency: number[] }>();
    for (const r of rows) {
      const modelId = String(r.modelId ?? "");
      const s = map.get(modelId) ?? { cost: [], latency: [] };
      s.cost.push(Number(r.avgCost ?? 0));
      s.latency.push(Number(r.avgLatency ?? 0));
      map.set(modelId, s);
    }
    return map;
  }

  private evalAnomaly(
    modelId: string,
    metric: "cost" | "latency",
    curVals: number[],
    priVals: number[],
  ): ModelAnomaly | null {
    if (curVals.length === 0 || priVals.length < MIN_ANOMALY_SAMPLES) return null;
    const currentMean = mean(curVals);
    const priorMean = mean(priVals);
    const priorStd = stddev(priVals, priorMean);
    const zScore = priorStd > 0 ? (currentMean - priorMean) / priorStd : 0;
    const pctChange =
      priorMean > 0 ? ((currentMean - priorMean) / priorMean) * 100 : 0;
    const isAnomaly =
      Math.abs(zScore) >= ANOMALY_Z_THRESHOLD ||
      Math.abs(pctChange) >= ANOMALY_PCT_THRESHOLD;
    return {
      modelId,
      metric,
      currentMean: round4(currentMean),
      priorMean: round4(priorMean),
      pctChange: round2(pctChange),
      zScore: round2(zScore),
      isAnomaly,
    };
  }
}

function mean(vals: number[]): number {
  if (vals.length === 0) return 0;
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function stddev(vals: number[], m: number): number {
  if (vals.length === 0) return 0;
  const variance =
    vals.reduce((s, v) => s + (v - m) * (v - m), 0) / vals.length;
  return Math.sqrt(variance);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}
