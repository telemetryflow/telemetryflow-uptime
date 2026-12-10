/**
 * AIClickHouseQuery Service
 * Injectable service wrapping ClickHouseService with convenience query methods
 * for the AI Intelligence module.
 */

import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

@Injectable()
export class AIClickHouseQueryService {
  private readonly logger = new Logger(AIClickHouseQueryService.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  /**
   * Query metrics data for anomaly baseline computation
   */
  async queryMetricsForBaseline(
    database: string,
    organizationId: string,
    metricName: string,
    lookbackWeeks: number,
  ): Promise<
    Array<{
      day_of_week: number;
      hour_of_day: number;
      value: number;
      timestamp: string;
    }>
  > {
    const lookbackDays = lookbackWeeks * 7;
    const client = this.clickhouse.getClient();
    const query = `
      SELECT
        toDayOfWeek(timestamp) AS day_of_week,
        toHour(timestamp) AS hour_of_day,
        value,
        toString(timestamp) AS ts
      FROM ${database}.metrics
      WHERE
        organization_id = {organizationId:String}
        AND metric_name = {metricName:String}
        AND timestamp >= now64(3) - INTERVAL ${Number(lookbackDays)} DAY
      ORDER BY timestamp
    `;
    // NOTE: the string timestamp is aliased `ts`, NOT `timestamp`. Aliasing it
    // back to `timestamp` shadows the real DateTime64 column, so toHour()/
    // toDayOfWeek(timestamp) and ORDER BY timestamp bind to the String alias and
    // crash with "Illegal type String of argument of function toHour".

    try {
      const result = await client.query({
        query,
        query_params: { organizationId, metricName },
        format: "JSONEachRow",
      });
      const rows = await result.json<{
        day_of_week: number;
        hour_of_day: number;
        value: number;
        ts: string;
      }>();
      return rows.map((r) => ({
        day_of_week: r.day_of_week,
        hour_of_day: r.hour_of_day,
        value: r.value,
        timestamp: r.ts,
      }));
    } catch (error) {
      this.logger.warn(
        `Failed to query metrics for baseline: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Query current metric value for anomaly evaluation
   */
  async queryCurrentMetricValue(
    database: string,
    organizationId: string,
    metricName: string,
    windowMinutes = 5,
  ): Promise<number | null> {
    const client = this.clickhouse.getClient();
    const query = `
      SELECT avg(value) AS current_value
      FROM ${database}.metrics
      WHERE
        organization_id = {organizationId:String}
        AND metric_name = {metricName:String}
        AND timestamp >= now64(3) - INTERVAL ${Number(windowMinutes)} MINUTE
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId, metricName },
        format: "JSONEachRow",
      });
      const rows = await result.json<{ current_value: number | null }>();
      return rows[0]?.current_value ?? null;
    } catch (error) {
      this.logger.warn(
        `Failed to query current metric value: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /**
   * Query log error volume for anomaly evaluation
   */
  async queryLogErrorVolume(
    database: string,
    organizationId: string,
    serviceName: string,
    windowMinutes = 5,
  ): Promise<number> {
    const client = this.clickhouse.getClient();
    const query = `
      SELECT count() AS error_count
      FROM ${database}.logs
      WHERE
        organization_id = {organizationId:String}
        AND (attributes['service.name'] = {serviceName:String} OR resource_attributes['service.name'] = {serviceName:String})
        AND severity_number >= 17
        AND timestamp >= now64(3) - INTERVAL ${Number(windowMinutes)} MINUTE
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId, serviceName },
        format: "JSONEachRow",
      });
      const rows = await result.json<{ error_count: number }>();
      return rows[0]?.error_count ?? 0;
    } catch (error) {
      this.logger.warn(
        `Failed to query log error volume: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    }
  }

  /**
   * Query current value for log-based signal types.
   * Dispatches to the appropriate ClickHouse logs table query based on metricName convention.
   *   error-rate / log.error.count  → count of severity >= 17 logs
   *   log-volume                    → total log count
   *   http-error-rate               → count of logs with HTTP 5xx status
   *   error-regex / (default)       → count of error-level logs
   */
  async queryCurrentLogValue(
    database: string,
    organizationId: string,
    metricName: string,
    windowMinutes = 5,
  ): Promise<number | null> {
    const client = this.clickhouse.getClient();

    let whereExtra = "AND severity_number >= 17";
    if (metricName === "log-volume") {
      whereExtra = "";
    } else if (metricName === "http-error-rate") {
      whereExtra = `AND (attributes['http.status_code'] >= '500' OR toInt32OrZero(attributes['http.status_code']) >= 500)`;
    }

    const query = `
      SELECT count() AS current_value
      FROM ${database}.logs
      WHERE
        organization_id = {organizationId:String}
        AND timestamp >= now64(3) - INTERVAL ${Number(windowMinutes)} MINUTE
        ${whereExtra}
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId },
        format: "JSONEachRow",
      });
      const rows = await result.json<{ current_value: number }>();
      return rows[0]?.current_value ?? null;
    } catch (error) {
      this.logger.warn(
        `Failed to query current log value: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /**
   * Query current value for trace-based signal types.
   *   p99-latency       → 99th-percentile span duration (ms)
   *   error-span-rate   → fraction of error spans (0–1)
   *   (default)         → average span duration (ms)
   */
  async queryCurrentTraceValue(
    database: string,
    organizationId: string,
    metricName: string,
    windowMinutes = 5,
  ): Promise<number | null> {
    const client = this.clickhouse.getClient();

    let selectExpr: string;
    if (metricName === "error-span-rate") {
      selectExpr = `countIf(status_code = 2) / greatest(count(), 1) AS current_value`;
    } else if (metricName === "p99-latency") {
      selectExpr = `quantile(0.99)(duration_ns) / 1e6 AS current_value`;
    } else {
      selectExpr = `avg(duration_ns) / 1e6 AS current_value`;
    }

    const query = `
      SELECT ${selectExpr}
      FROM ${database}.traces
      WHERE
        organization_id = {organizationId:String}
        AND timestamp >= now64(3) - INTERVAL ${Number(windowMinutes)} MINUTE
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId },
        format: "JSONEachRow",
      });
      const rows = await result.json<{ current_value: number }>();
      return rows[0]?.current_value ?? null;
    } catch (error) {
      this.logger.warn(
        `Failed to query current trace value: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /**
   * Query recent anomaly events for correlation
   */
  async queryRecentAnomalyEvents(
    database: string,
    organizationId: string,
    windowMinutes: number,
  ): Promise<
    Array<{
      id: string;
      detection_rule_id: string;
      anomaly_score: number;
      signal_type: string;
      timestamp: string;
    }>
  > {
    const client = this.clickhouse.getClient();
    const query = `
      SELECT
        id,
        detection_rule_id,
        anomaly_score,
        signal_type,
        toString(timestamp) AS timestamp
      FROM ${database}.anomaly_events
      WHERE
        organization_id = {organizationId:String}
        AND timestamp >= now64(3) - INTERVAL ${Number(windowMinutes)} MINUTE
      ORDER BY timestamp DESC
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId },
        format: "JSONEachRow",
      });
      return await result.json<{
        id: string;
        detection_rule_id: string;
        anomaly_score: number;
        signal_type: string;
        timestamp: string;
      }>();
    } catch (error) {
      this.logger.warn(
        `Failed to query recent anomaly events: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Insert an anomaly event into ClickHouse
   */
  async insertAnomalyEvent(
    database: string,
    event: Record<string, unknown>,
  ): Promise<void> {
    const client = this.clickhouse.getClient();
    try {
      await client.insert({
        table: `${database}.anomaly_events`,
        values: [event],
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert anomaly event: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  /**
   * Query metric time-series for predictive trend analysis
   */
  async queryMetricTimeSeries(
    organizationId: string,
    resourceType: string,
    from: Date,
    to: Date,
  ): Promise<Array<{ timestamp: number; value: number }>> {
    const client = this.clickhouse.getClient();
    // Use the platform-resolved database (same source as every sibling method /
    // qualifyTable) instead of a hardcoded env-var fallback, so multi-tenant
    // deployments never query the wrong database.
    const db = this.clickhouse.getDatabase();

    const metricPattern = resourceType === "cpu"
      ? "system.cpu.utilization"
      : resourceType === "memory"
        ? "system.memory.utilization"
        : resourceType === "disk"
          ? "system.disk.utilization"
          : resourceType === "network"
            ? "system.network.utilization"
            : `${resourceType}.utilization`;

    const query = `
      SELECT
        toUnixTimestamp(timestamp) * 1000 AS ts,
        avg(value) AS value
      FROM ${db}.metrics
      WHERE
        organization_id = {organizationId:String}
        AND metric_name = {metricPattern:String}
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY ts
      ORDER BY ts ASC
    `;

    try {
      const result = await client.query({
        query,
        query_params: {
          organizationId,
          metricPattern,
          fromTime: from.toISOString(),
          toTime: to.toISOString(),
        },
        format: "JSONEachRow",
      });
      const rows = await result.json<{ ts: number; value: number }>();
      return rows.map((r) => ({ timestamp: Number(r.ts), value: Number(r.value) }));
    } catch (error) {
      this.logger.warn(`Failed to query metric time series: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
  }

  /**
   * Insert or replace anomaly baseline segments
   */
  async insertBaselineSegments(
    database: string,
    segments: Record<string, unknown>[],
  ): Promise<void> {
    if (segments.length === 0) return;
    const client = this.clickhouse.getClient();
    try {
      await client.insert({
        table: `${database}.anomaly_baselines`,
        values: segments,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert baseline segments: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  /**
   * Query baseline for a specific rule and current time segment
   */
  async queryBaseline(
    database: string,
    organizationId: string,
    detectionRuleId: string,
    dayOfWeek: number,
    hourOfDay: number,
  ): Promise<{
    mean: number;
    stddev: number;
    median: number;
    p05: number;
    p95: number;
    iqr: number;
    sample_count: number;
  } | null> {
    const client = this.clickhouse.getClient();
    const query = `
      SELECT
        mean,
        stddev,
        median,
        p05,
        p95,
        iqr,
        sample_count
      FROM ${database}.anomaly_baselines
      WHERE
        organization_id = {organizationId:String}
        AND detection_rule_id = {detectionRuleId:String}
        AND day_of_week = ${Number(dayOfWeek)}
        AND hour_of_day = ${Number(hourOfDay)}
      ORDER BY computed_at DESC
      LIMIT 1
    `;

    try {
      const result = await client.query({
        query,
        query_params: { organizationId, detectionRuleId },
        format: "JSONEachRow",
      });
      const rows = await result.json<{
        mean: number;
        stddev: number;
        median: number;
        p05: number;
        p95: number;
        iqr: number;
        sample_count: number;
      }>();
      return rows[0] ?? null;
    } catch (error) {
      this.logger.warn(
        `Failed to query baseline: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }
}
