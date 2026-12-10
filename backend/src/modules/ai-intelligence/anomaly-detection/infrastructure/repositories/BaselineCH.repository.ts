/**
 * Baseline ClickHouse Repository
 */
import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import type {
  IBaselineRepository,
  BaselineSegment,
} from "../../domain/repositories/IBaselineRepository";

@Injectable()
export class BaselineCHRepository implements IBaselineRepository {
  private readonly logger = new Logger(BaselineCHRepository.name);
  private readonly db = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  async findSegment(
    organizationId: string,
    detectionRuleId: string,
    dayOfWeek: number,
    hourOfDay: number,
  ): Promise<BaselineSegment | null> {
    const result = await this.client.query({
      query: `
        SELECT *
        FROM ${this.db}.anomaly_baselines
        WHERE
          organization_id = {organizationId:String}
          AND detection_rule_id = {detectionRuleId:String}
          AND day_of_week = {dayOfWeek:UInt8}
          AND hour_of_day = {hourOfDay:UInt8}
        ORDER BY computed_at DESC
        LIMIT 1
      `,
      query_params: { organizationId, detectionRuleId, dayOfWeek, hourOfDay },
      format: "JSONEachRow",
    });

    const rows = await result.json<Record<string, unknown>>();
    if (!rows[0]) return null;
    return this.toSegment(rows[0]);
  }

  async findAllForRule(
    organizationId: string,
    detectionRuleId: string,
  ): Promise<BaselineSegment[]> {
    const result = await this.client.query({
      query: `
        SELECT *
        FROM ${this.db}.anomaly_baselines
        WHERE
          organization_id = {organizationId:String}
          AND detection_rule_id = {detectionRuleId:String}
        ORDER BY day_of_week, hour_of_day
      `,
      query_params: { organizationId, detectionRuleId },
      format: "JSONEachRow",
    });

    const rows = await result.json<Record<string, unknown>>();
    return rows.map((r) => this.toSegment(r));
  }

  async saveSegments(segments: BaselineSegment[]): Promise<void> {
    if (segments.length === 0) return;

    const rows = segments.map((s) => ({
      organization_id: s.organizationId,
      detection_rule_id: s.detectionRuleId,
      metric_name: s.metricName,
      day_of_week: s.dayOfWeek,
      hour_of_day: s.hourOfDay,
      mean: s.mean,
      stddev: s.stddev,
      median: s.median,
      p05: s.p05,
      p95: s.p95,
      iqr: s.iqr,
      sample_count: s.sampleCount,
      computed_at: s.computedAt.toISOString(),
    }));

    await this.client.insert({
      table: `${this.db}.anomaly_baselines`,
      values: rows,
      format: "JSONEachRow",
    });
  }

  async deleteForRule(
    organizationId: string,
    detectionRuleId: string,
  ): Promise<void> {
    // ClickHouse doesn't support DELETE easily — use TTL or lightweight delete
    this.logger.log(
      `Baseline cleanup for rule ${detectionRuleId} (org=${organizationId}, new baselines will replace via ReplacingMergeTree)`,
    );
  }

  private toSegment(r: Record<string, unknown>): BaselineSegment {
    return {
      organizationId: String(r.organization_id),
      detectionRuleId: String(r.detection_rule_id),
      metricName: String(r.metric_name),
      dayOfWeek: Number(r.day_of_week),
      hourOfDay: Number(r.hour_of_day),
      mean: Number(r.mean),
      stddev: Number(r.stddev),
      median: Number(r.median),
      p05: Number(r.p05),
      p95: Number(r.p95),
      iqr: Number(r.iqr),
      sampleCount: Number(r.sample_count),
      computedAt: new Date(String(r.computed_at)),
    };
  }
}
