/**
 * AI Observability — ClickHouse read repository (Wave 3).
 *
 * Read-only projections over `${database}.llm_traces` / `${database}.llm_spans`.
 * Discipline (see backend/CLAUDE.md):
 *   - Fully `${database}.`-prefixed table refs (getDatabase(), no hardcoded name).
 *   - Datetime bounds wrapped `parseDateTime64BestEffort({p:String}, 3)`.
 *   - ALL filter values bound via `query_params` (no string interpolation).
 *   - Every query org-scoped from the resolved JWT context.
 *   - `toUnixTimestamp64Milli(timestamp)` is valid here — `timestamp` is a real
 *     DateTime64(3) column (NOT a `toStartOfInterval(...)` DateTime expression).
 */
import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  TELEMETRYFLOW_SOFT_LIMIT,
  TELEMETRYFLOW_HARD_LIMIT,
} from "@/shared/constants/telemetry-limits";
import type {
  IAiObsReadRepository,
  AiObsOverview,
  LlmTrace,
  LlmSpan,
  ListLlmTracesFilter,
} from "../../domain/repositories/IAiObsReadRepository";

type Row = Record<string, unknown>;

/** ClickHouse DateTime64(3)-compatible UTC string from an ISO date. */
function toChTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

@Injectable()
export class AiObsReadCHRepository implements IAiObsReadRepository {
  private readonly logger = new Logger(AiObsReadCHRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  private get db(): string {
    return this.clickhouse.getDatabase();
  }

  async getOverview(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsOverview> {
    const query = `
      SELECT
        uniqExact(trace_id)                                      AS traceCount,
        count()                                                  AS spanCount,
        countIf(status_code = 'error') / greatest(count(), 1)    AS errorRate,
        quantile(0.95)(latency_ms)                               AS p95LatencyMs,
        sum(total_tokens)                                        AS totalTokens,
        sum(cost_estimate)                                       AS totalCost,
        uniqExactIf(model_id, model_id != '')                    AS modelCount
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
    const row = ((await result.json<Row>())[0] ?? {}) as Row;
    return {
      traceCount: Number(row.traceCount ?? 0),
      spanCount: Number(row.spanCount ?? 0),
      errorRate: Number(row.errorRate ?? 0),
      p95LatencyMs: Number(row.p95LatencyMs ?? 0),
      totalTokens: Number(row.totalTokens ?? 0),
      totalCost: Number(row.totalCost ?? 0),
      modelCount: Number(row.modelCount ?? 0),
    };
  }

  async listTraces(
    filter: ListLlmTracesFilter,
  ): Promise<{ items: LlmTrace[]; total: number }> {
    const limit = Math.min(
      filter.limit || TELEMETRYFLOW_SOFT_LIMIT,
      TELEMETRYFLOW_HARD_LIMIT,
    );
    const offset = Math.max(filter.offset || 0, 0);
    const from = filter.from ?? new Date(Date.now() - 24 * 3_600_000);
    const to = filter.to ?? new Date();

    const conditions: string[] = [
      "organization_id = {orgId:String}",
      "timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)",
      "timestamp <= parseDateTime64BestEffort({toTime:String}, 3)",
    ];
    const params: Record<string, string | number> = {
      orgId: filter.organizationId,
      fromTime: toChTs(from),
      toTime: toChTs(to),
    };

    if (filter.status) {
      conditions.push("status_code = {status:String}");
      params.status = filter.status;
    }
    if (filter.search) {
      conditions.push("(name ILIKE {search:String} OR trace_id ILIKE {search:String})");
      params.search = `%${filter.search}%`;
    }
    if (filter.model) {
      // llm_traces has no model column — restrict to traces that contain a span
      // with the requested model (subquery is itself org-scoped).
      conditions.push(
        `trace_id IN (
          SELECT trace_id FROM ${this.db}.llm_spans
          WHERE organization_id = {orgId:String}
            AND model_id = {model:String}
            AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
            AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
        )`,
      );
      params.model = filter.model;
    }

    const where = conditions.join(" AND ");
    const dataQuery = `
      SELECT
        trace_id, name, kind, status_code, latency_ms,
        total_tokens, input_tokens, output_tokens, span_count, cost_estimate,
        user_id, session_id, toString(timestamp) AS timestamp_str
      FROM ${this.db}.llm_traces
      WHERE ${where}
      ORDER BY timestamp DESC
      LIMIT {qLimit:UInt32} OFFSET {qOffset:UInt32}
    `;
    const countQuery = `
      SELECT count() AS total
      FROM ${this.db}.llm_traces
      WHERE ${where}
    `;

    const [dataResult, countResult] = await Promise.all([
      this.client.query({
        query: dataQuery,
        query_params: { ...params, qLimit: limit, qOffset: offset },
        format: "JSONEachRow",
      }),
      this.client.query({
        query: countQuery,
        query_params: params,
        format: "JSONEachRow",
      }),
    ]);

    const rows = await dataResult.json<Row>();
    const countRow = ((await countResult.json<Row>())[0] ?? {}) as Row;
    const items = rows.map((r) => this.rowToTrace(r));
    await this.enrichTraces(items, filter.organizationId);
    return {
      items,
      total: Number(countRow.total ?? 0),
    };
  }

  /**
   * Enrich trace rows with per-trace span aggregations (`model`, `models`,
   * `errorCount`) — `llm_traces` lacks a model column, so these are derived from
   * `${db}.llm_spans` grouped by trace_id. Scoped by org + the exact trace_ids
   * (bound as an `Array(String)` param), so no datetime bounds are needed here.
   * The dominant model uses a two-level `argMax(model_id, cnt)` (per-model count
   * inner group → most-frequent per trace).
   */
  private async enrichTraces(
    traces: LlmTrace[],
    organizationId: string,
  ): Promise<void> {
    const traceIds = traces.map((t) => t.traceId).filter((id) => id.length > 0);
    if (traceIds.length === 0) return;

    const query = `
      SELECT
        trace_id,
        argMax(model_id, cnt)                        AS model,
        groupUniqArrayIf(model_id, model_id != '')   AS models,
        sum(err)                                      AS errorCount
      FROM (
        SELECT
          trace_id,
          model_id,
          count()                          AS cnt,
          countIf(status_code = 'error')   AS err
        FROM ${this.db}.llm_spans
        WHERE organization_id = {orgId:String}
          AND trace_id IN {traceIds:Array(String)}
        GROUP BY trace_id, model_id
      )
      GROUP BY trace_id
    `;
    const result = await this.client.query({
      query,
      query_params: { orgId: organizationId, traceIds },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    const byTrace = new Map<string, Row>();
    for (const r of rows) byTrace.set(String(r.trace_id ?? ""), r);

    for (const t of traces) {
      const r = byTrace.get(t.traceId);
      if (!r) continue;
      t.model = String(r.model ?? "");
      t.models = Array.isArray(r.models) ? (r.models as string[]) : [];
      t.errorCount = Number(r.errorCount ?? 0);
    }
  }

  async getTraceById(
    traceId: string,
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<LlmTrace | null> {
    const query = `
      SELECT
        trace_id, name, kind, status_code, latency_ms,
        total_tokens, input_tokens, output_tokens, span_count, cost_estimate,
        user_id, session_id, toString(timestamp) AS timestamp_str
      FROM ${this.db}.llm_traces
      WHERE organization_id = {orgId:String}
        AND trace_id = {traceId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT 1
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        traceId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    if (!rows[0]) return null;
    const trace = this.rowToTrace(rows[0]);
    await this.enrichTraces([trace], organizationId);
    return trace;
  }

  async getTraceSpans(
    traceId: string,
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<LlmSpan[]> {
    const query = `
      SELECT
        span_id, parent_span_id, trace_id, name, span_kind,
        model_id, provider_type, latency_ms,
        toString(timestamp) AS timestamp_str,
        toUnixTimestamp64Milli(timestamp) AS timestamp_ms,
        prompt_tokens, completion_tokens, total_tokens,
        status_code, error_type, cost_estimate,
        prompt_summary, completion_summary, attributes
      FROM ${this.db}.llm_spans
      WHERE organization_id = {orgId:String}
        AND trace_id = {traceId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp ASC
      LIMIT {qLimit:UInt32}
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        traceId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
        qLimit: TELEMETRYFLOW_HARD_LIMIT,
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    return rows.map((r) => this.rowToSpan(r));
  }

  private rowToTrace(r: Row): LlmTrace {
    return {
      traceId: String(r.trace_id ?? ""),
      name: String(r.name ?? ""),
      kind: String(r.kind ?? ""),
      statusCode: String(r.status_code ?? ""),
      latencyMs: Number(r.latency_ms ?? 0),
      totalTokens: Number(r.total_tokens ?? 0),
      inputTokens: Number(r.input_tokens ?? 0),
      outputTokens: Number(r.output_tokens ?? 0),
      spanCount: Number(r.span_count ?? 0),
      costEstimate: Number(r.cost_estimate ?? 0),
      userId: String(r.user_id ?? ""),
      sessionId: String(r.session_id ?? ""),
      timestamp: String(r.timestamp_str ?? ""),
      // Enriched from llm_spans by enrichTraces(); default-empty until then.
      model: "",
      models: [],
      errorCount: 0,
    };
  }

  private rowToSpan(r: Row): LlmSpan {
    return {
      spanId: String(r.span_id ?? ""),
      parentSpanId: String(r.parent_span_id ?? ""),
      traceId: String(r.trace_id ?? ""),
      name: String(r.name ?? ""),
      spanKind: String(r.span_kind ?? ""),
      modelId: String(r.model_id ?? ""),
      providerType: String(r.provider_type ?? ""),
      latencyMs: Number(r.latency_ms ?? 0),
      timestamp: String(r.timestamp_str ?? ""),
      timestampMs: Number(r.timestamp_ms ?? 0),
      promptTokens: Number(r.prompt_tokens ?? 0),
      completionTokens: Number(r.completion_tokens ?? 0),
      totalTokens: Number(r.total_tokens ?? 0),
      statusCode: String(r.status_code ?? ""),
      errorType: String(r.error_type ?? ""),
      costEstimate: Number(r.cost_estimate ?? 0),
      promptSummary: String(r.prompt_summary ?? ""),
      completionSummary: String(r.completion_summary ?? ""),
      attributes: String(r.attributes ?? ""),
    };
  }
}
