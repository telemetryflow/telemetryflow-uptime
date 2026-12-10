/**
 * AnomalyEvent ClickHouse Repository
 */
import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import type {
  IAnomalyEventRepository,
  AnomalyEventFilter,
  AnomalyStats,
  AnomalyTimelinePoint,
} from "../../domain/repositories/IAnomalyEventRepository";
import {
  AnomalyEvent,
  type AnomalyEventProps,
} from "../../domain/entities/AnomalyEvent";

@Injectable()
export class AnomalyEventCHRepository implements IAnomalyEventRepository {
  private readonly logger = new Logger(AnomalyEventCHRepository.name);
  private readonly db = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  async insert(event: AnomalyEventProps): Promise<void> {
    await this.client.insert({
      table: `${this.db}.anomaly_events`,
      values: [
        {
          id: event.id,
          organization_id: event.organizationId,
          workspace_id: event.workspaceId ?? "",
          detection_rule_id: event.detectionRuleId,
          metric_name: event.metricName,
          signal_type: event.signalType,
          observed_value: event.observedValue,
          expected_value: event.expectedValue,
          anomaly_score: event.anomalyScore,
          z_score: event.zScore,
          sigma_level: event.sigmaLevel,
          severity: event.severity,
          detection_method: event.detectionMethod,
          labels: JSON.stringify(event.labels),
          resource_attributes: JSON.stringify(event.resourceAttributes),
          correlated_signals: event.correlatedSignals,
          llm_analysis: event.llmAnalysis ?? "",
          timestamp: event.timestamp.toISOString(),
        },
      ],
      format: "JSONEachRow",
    });
  }

  async findAll(
    filter: AnomalyEventFilter,
  ): Promise<{ items: AnomalyEvent[]; total: number }> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const offset = (page - 1) * pageSize;

    // SECURITY: all filter values bound as ClickHouse parameters (no raw
    // string interpolation). DateTime64 columns compared via parseDateTime64BestEffort.
    const conditions = [`organization_id = {organizationId:String}`];
    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
    };
    if (filter.detectionRuleId) {
      conditions.push(`detection_rule_id = {detectionRuleId:String}`);
      params.detectionRuleId = filter.detectionRuleId;
    }
    if (filter.severity) {
      conditions.push(`severity = {severity:String}`);
      params.severity = filter.severity;
    }
    if (filter.signalType) {
      conditions.push(`signal_type = {signalType:String}`);
      params.signalType = filter.signalType;
    }
    if (filter.from) {
      conditions.push(`timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`);
      params.fromTime = filter.from.toISOString();
    }
    if (filter.to) {
      conditions.push(`timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`);
      params.toTime = filter.to.toISOString();
    }
    const where = `WHERE ${conditions.join(" AND ")}`;

    const [dataResult, countResult] = await Promise.all([
      this.client.query({
        query: `SELECT * FROM ${this.db}.anomaly_events ${where} ORDER BY timestamp DESC LIMIT {pageSize:UInt64} OFFSET {offset:UInt64}`,
        format: "JSONEachRow",
        query_params: { ...params, pageSize, offset },
      }),
      this.client.query({
        query: `SELECT count() AS total FROM ${this.db}.anomaly_events ${where}`,
        format: "JSONEachRow",
        query_params: params,
      }),
    ]);

    const rows = await dataResult.json<Record<string, unknown>>();
    const countRow = (await countResult.json<{ total: number }>())[0];

    return {
      items: rows.map((r) => this.rowToEvent(r)),
      total: countRow?.total ?? 0,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<AnomalyEvent | null> {
    const result = await this.client.query({
      query: `SELECT * FROM ${this.db}.anomaly_events WHERE id = {id:String} AND organization_id = {organizationId:String} LIMIT 1`,
      format: "JSONEachRow",
      query_params: { id, organizationId },
    });

    const rows = await result.json<Record<string, unknown>>();
    if (!rows[0]) return null;
    return this.rowToEvent(rows[0]);
  }

  async getStats(organizationId: string): Promise<AnomalyStats> {
    const result = await this.client.query({
      query: `
        SELECT
          countIf(timestamp >= now64(3) - INTERVAL 24 HOUR) AS total_events_24h,
          countIf(timestamp >= now64(3) - INTERVAL 24 HOUR AND severity = 'critical') AS critical_count_24h,
          countIf(timestamp >= now64(3) - INTERVAL 24 HOUR AND severity = 'warning') AS warning_count_24h,
          avgIf(anomaly_score, timestamp >= now64(3) - INTERVAL 24 HOUR) AS avg_score_24h
        FROM ${this.db}.anomaly_events
        WHERE organization_id = {organizationId:String}
      `,
      format: "JSONEachRow",
      query_params: { organizationId },
    });

    const row = (await result.json<Record<string, unknown>>())[0] ?? {};
    return {
      totalEvents24h: Number(row.total_events_24h ?? 0),
      activeRules: 0, // populated by query handler
      avgScore24h: Number(row.avg_score_24h ?? 0),
      criticalCount24h: Number(row.critical_count_24h ?? 0),
      warningCount24h: Number(row.warning_count_24h ?? 0),
    };
  }

  async getTimeline(
    organizationId: string,
    from: Date,
    to: Date,
    _interval = "1h",
  ): Promise<AnomalyTimelinePoint[]> {
    const result = await this.client.query({
      query: `
        SELECT
          toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS ts,
          count() AS count,
          avg(anomaly_score) AS avg_score,
          max(anomaly_score) AS max_score
        FROM ${this.db}.anomaly_events
        WHERE
          organization_id = {organizationId:String}
          AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                            AND parseDateTime64BestEffort({toTime:String}, 3)
        GROUP BY ts
        ORDER BY ts ASC
      `,
      format: "JSONEachRow",
      query_params: {
        organizationId,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
    });

    const rows = await result.json<Record<string, unknown>>();
    return rows.map((r) => ({
      timestamp: String(r.ts),
      count: Number(r.count),
      avgScore: Number(r.avg_score),
      maxScore: Number(r.max_score),
    }));
  }

  async updateLLMAnalysis(id: string, analysis: string): Promise<void> {
    // ClickHouse doesn't support UPDATE — log for now
    this.logger.log(
      `LLM analysis generated for anomaly event ${id} (${analysis.length} chars)`,
    );
  }

  private rowToEvent(r: Record<string, unknown>): AnomalyEvent {
    return AnomalyEvent.create({
      id: String(r.id),
      organizationId: String(r.organization_id),
      workspaceId: r.workspace_id ? String(r.workspace_id) : undefined,
      detectionRuleId: String(r.detection_rule_id),
      metricName: String(r.metric_name),
      signalType: String(r.signal_type),
      observedValue: Number(r.observed_value),
      expectedValue: Number(r.expected_value),
      anomalyScore: Number(r.anomaly_score),
      zScore: Number(r.z_score),
      sigmaLevel: Number(r.sigma_level),
      severity: String(r.severity),
      detectionMethod: String(r.detection_method),
      labels:
        typeof r.labels === "object" && r.labels
          ? (r.labels as Record<string, string>)
          : {},
      resourceAttributes:
        typeof r.resource_attributes === "object" && r.resource_attributes
          ? (r.resource_attributes as Record<string, string>)
          : {},
      correlatedSignals: Array.isArray(r.correlated_signals)
        ? (r.correlated_signals as string[])
        : [],
      llmAnalysis: r.llm_analysis ? String(r.llm_analysis) : undefined,
      timestamp: new Date(String(r.timestamp)),
    });
  }
}
