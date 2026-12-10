/**
 * RDS PostgreSQL Alert Evaluator
 *
 * Wires RDS PostgreSQL metric sources into alert evaluation.
 * Supports querying from:
 *   - db_rds_postgresql_metrics (CloudWatch, Enhanced Monitoring, agent metrics)
 *   - db_rds_postgresql_queries (pg_stat_statements query performance data)
 *
 * Special detections:
 *   - Transaction ID wraparound risk (MaximumUsedTransactionIDs)
 *   - WAL growth rate monitoring (TransactionLogsDiskUsage delta)
 *   - Deadlock detection from query data
 */

import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { EventEmitter2 } from "@nestjs/event-emitter";

// ============================================================================
// Types
// ============================================================================

export interface AlertEvaluationContext {
  organizationId: string;
  instanceId: string;
  dbInstanceIdentifier: string;
  evaluationWindow: string; // e.g., "5m", "10m"
}

export interface MetricSnapshot {
  metricName: string;
  value: number;
  timestamp: Date;
  source: string;
}

export interface AlertEvaluationResult {
  ruleId: string;
  ruleName: string;
  severity: "critical" | "warning" | "info";
  fired: boolean;
  value: number;
  threshold: number;
  message: string;
  evaluatedAt: Date;
}

export interface WraparoundStatus {
  currentXidCount: number;
  wraparoundThreshold: number;
  percentageUsed: number;
  riskLevel: "none" | "low" | "medium" | "high" | "critical";
}

export interface WalGrowthRate {
  currentBytes: number;
  previousBytes: number;
  growthBytesPerHour: number;
  growthRateExceeded: boolean;
}

// ============================================================================
// Alert Rule Definitions
// ============================================================================

interface AlertRuleDefinition {
  id: string;
  name: string;
  metricName: string;
  operator: "gt" | "gte" | "lt" | "lte" | "eq";
  threshold: number;
  duration: string;
  severity: "critical" | "warning" | "info";
  description: string;
  requiresDelta?: boolean; // For rate-based alerts
  deltaWindowMinutes?: number;
}

const ALERT_RULES: AlertRuleDefinition[] = [
  {
    id: "rds-pg-cpu-high",
    name: "RDS PG CPU > 90%",
    metricName: "CPUUtilization",
    operator: "gt",
    threshold: 90,
    duration: "5m",
    severity: "critical",
    description: "CPU utilization exceeds 90%",
  },
  {
    id: "rds-pg-storage-low",
    name: "RDS PG Free Storage < 10%",
    metricName: "FreeStorageSpace",
    operator: "lt",
    threshold: 10,
    duration: "5m",
    severity: "critical",
    description: "Free storage below 10%",
  },
  {
    id: "rds-pg-connections-high",
    name: "RDS PG Connections > 90%",
    metricName: "DatabaseConnections",
    operator: "gt",
    threshold: 0.9,
    duration: "5m",
    severity: "warning",
    description: "Connection utilization exceeds 90%",
  },
  {
    id: "rds-pg-replica-lag",
    name: "RDS PG Replica Lag > 30s",
    metricName: "ReplicaLag",
    operator: "gt",
    threshold: 30,
    duration: "5m",
    severity: "warning",
    description: "Replica lag exceeds 30 seconds",
  },
  {
    id: "rds-pg-deadlocks",
    name: "RDS PG Deadlocks Detected",
    metricName: "Deadlocks",
    operator: "gt",
    threshold: 0,
    duration: "5m",
    severity: "warning",
    description: "Deadlocks detected",
  },
  {
    id: "rds-pg-xid-wraparound",
    name: "RDS PG Transaction ID Wraparound Risk",
    metricName: "MaximumUsedTransactionIDs",
    operator: "gt",
    threshold: 1000000000,
    duration: "5m",
    severity: "critical",
    description: "Transaction ID count exceeds 1 billion",
  },
  {
    id: "rds-pg-wal-growth",
    name: "RDS PG WAL Disk Usage > 1GB/hour",
    metricName: "TransactionLogsDiskUsage",
    operator: "gt",
    threshold: 1073741824, // 1GB
    duration: "5m",
    severity: "warning",
    description: "WAL disk usage growing > 1GB/hour",
    requiresDelta: true,
    deltaWindowMinutes: 60,
  },
  {
    id: "rds-pg-disk-queue",
    name: "RDS PG Disk Queue Depth > 10",
    metricName: "DiskQueueDepth",
    operator: "gt",
    threshold: 10,
    duration: "5m",
    severity: "warning",
    description: "Disk queue depth exceeds 10",
  },
  {
    id: "rds-pg-commit-latency",
    name: "RDS PG Commit Latency > 100ms",
    metricName: "CommitLatency",
    operator: "gt",
    threshold: 0.1,
    duration: "5m",
    severity: "warning",
    description: "Commit latency exceeds 100ms",
  },
  {
    id: "rds-pg-login-failures",
    name: "RDS PG Login Failures > 10",
    metricName: "LoginFailures",
    operator: "gt",
    threshold: 10,
    duration: "5m",
    severity: "warning",
    description: "Login failures exceed 10 in 5 minutes",
  },
];

@Injectable()
export class RdsPostgresqlAlertEvaluator {
  private readonly logger = new Logger(RdsPostgresqlAlertEvaluator.name);

  private readonly METRICS_TABLE = "db_rds_postgresql_metrics";
  private readonly QUERIES_TABLE = "db_rds_postgresql_queries";

  constructor(
    private readonly clickhouse: ClickHouseService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  // ===========================================================================
  // Main Evaluation
  // ===========================================================================

  /**
   * Evaluate all alert rules for a given instance.
   */
  async evaluateInstance(
    context: AlertEvaluationContext,
  ): Promise<AlertEvaluationResult[]> {
    const results: AlertEvaluationResult[] = [];

    // Fetch latest metric snapshot
    const metrics = await this.fetchLatestMetrics(context);

    // Fetch WAL growth rate for delta-based alerts
    const walGrowth = await this.calculateWalGrowthRate(context);

    for (const rule of ALERT_RULES) {
      const result = await this.evaluateRule(rule, metrics, context, walGrowth);
      results.push(result);

      // Emit alert event if fired
      if (result.fired) {
        this.emitAlertEvent(result, context);
      }
    }

    return results;
  }

  // ===========================================================================
  // Rule Evaluation
  // ===========================================================================

  private async evaluateRule(
    rule: AlertRuleDefinition,
    metrics: MetricSnapshot[],
    context: AlertEvaluationContext,
    walGrowth?: WalGrowthRate,
  ): Promise<AlertEvaluationResult> {
    const now = new Date();

    // Handle WAL growth rate as special case
    if (rule.requiresDelta && rule.metricName === "TransactionLogsDiskUsage") {
      const growthRate = walGrowth?.growthBytesPerHour ?? 0;
      const fired = this.compareValue(growthRate, rule.operator, rule.threshold);

      return {
        ruleId: rule.id,
        ruleName: rule.name,
        severity: rule.severity,
        fired,
        value: growthRate,
        threshold: rule.threshold,
        message: fired
          ? `${rule.description}: ${this.formatBytes(growthRate)}/hour on ${context.dbInstanceIdentifier}`
          : `OK: WAL growth rate ${this.formatBytes(growthRate)}/hour`,
        evaluatedAt: now,
      };
    }

    // Standard metric evaluation
    const matchingMetrics = metrics.filter(
      (m) => m.metricName === rule.metricName,
    );

    if (matchingMetrics.length === 0) {
      return {
        ruleId: rule.id,
        ruleName: rule.name,
        severity: rule.severity,
        fired: false,
        value: 0,
        threshold: rule.threshold,
        message: `No data available for metric ${rule.metricName}`,
        evaluatedAt: now,
      };
    }

    // Use the latest value
    const latestMetric = matchingMetrics.reduce((latest, m) =>
      m.timestamp > latest.timestamp ? m : latest,
    );

    // For connection utilization, normalize to percentage of max_connections
    let value = latestMetric.value;
    if (rule.metricName === "DatabaseConnections") {
      // CloudWatch provides absolute count; threshold is ratio (0-1)
      // Assume max_connections from metric labels or default 200
      const maxConnections =
        parseFloat(latestMetric.source?.split(":")[1] ?? "200") || 200;
      value = value / maxConnections;
    }

    const fired = this.compareValue(value, rule.operator, rule.threshold);

    return {
      ruleId: rule.id,
      ruleName: rule.name,
      severity: rule.severity,
      fired,
      value,
      threshold: rule.threshold,
      message: fired
        ? `${rule.description}: ${value.toFixed(2)} on ${context.dbInstanceIdentifier}`
        : `OK: ${rule.metricName} = ${value.toFixed(2)}`,
      evaluatedAt: now,
    };
  }

  // ===========================================================================
  // Metric Fetching
  // ===========================================================================

  /**
   * Fetch latest metrics for an instance from ClickHouse.
   */
  private async fetchLatestMetrics(
    context: AlertEvaluationContext,
  ): Promise<MetricSnapshot[]> {
    const durationMs = this.parseDuration(context.evaluationWindow);
    const from = new Date(Date.now() - durationMs);
    const to = new Date();

    try {
      const query = `
        SELECT
          metric_name,
          avg(metric_value) AS value,
          max(timestamp) AS latest_ts,
          any(source) AS source
        FROM ${this.q(this.METRICS_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        GROUP BY metric_name
        ORDER BY metric_name
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: {
          orgId: context.organizationId,
          instanceId: context.instanceId,
          from: from.toISOString(),
          to: to.toISOString(),
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        value: number;
        latest_ts: string;
        source: string;
      }>;

      return rows.map((row) => ({
        metricName: row.metric_name,
        value: Number(row.value),
        timestamp: new Date(row.latest_ts),
        source: row.source,
      }));
    } catch (error) {
      this.logger.error(
        `Failed to fetch metrics for alert evaluation: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  // ===========================================================================
  // Special Detectors
  // ===========================================================================

  /**
   * Calculate WAL growth rate over the specified window.
   */
  private async calculateWalGrowthRate(
    context: AlertEvaluationContext,
  ): Promise<WalGrowthRate | undefined> {
    try {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      const query = `
        SELECT
          argMax(metric_value, timestamp) AS current_bytes,
          argMin(metric_value, timestamp) AS previous_bytes
        FROM ${this.q(this.METRICS_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND metric_name = 'TransactionLogsDiskUsage'
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: {
          orgId: context.organizationId,
          instanceId: context.instanceId,
          from: oneHourAgo.toISOString(),
          to: now.toISOString(),
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        current_bytes: string;
        previous_bytes: string;
      }>;

      if (rows.length === 0) return undefined;

      const currentBytes = Number(rows[0].current_bytes);
      const previousBytes = Number(rows[0].previous_bytes);
      const growthBytesPerHour = Math.max(0, currentBytes - previousBytes);

      return {
        currentBytes,
        previousBytes,
        growthBytesPerHour,
        growthRateExceeded: growthBytesPerHour > 1073741824, // > 1GB/hour
      };
    } catch (error) {
      this.logger.warn(
        `Failed to calculate WAL growth rate: ${error instanceof Error ? error.message : String(error)}`,
      );
      return undefined;
    }
  }

  /**
   * Check transaction ID wraparound status.
   */
  async checkWraparoundStatus(
    context: AlertEvaluationContext,
  ): Promise<WraparoundStatus> {
    try {
      const query = `
        SELECT
          max(metric_value) AS current_xid_count
        FROM ${this.q(this.METRICS_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND metric_name = 'MaximumUsedTransactionIDs'
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: {
          orgId: context.organizationId,
          instanceId: context.instanceId,
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{ current_xid_count: string }>;

      const currentXidCount = rows.length > 0 ? Number(rows[0].current_xid_count) : 0;
      const wraparoundThreshold = 2000000000; // ~2 billion (PostgreSQL wraps at ~2.1B)
      const percentageUsed = (currentXidCount / wraparoundThreshold) * 100;

      let riskLevel: WraparoundStatus["riskLevel"] = "none";
      if (percentageUsed >= 75) riskLevel = "critical";
      else if (percentageUsed >= 50) riskLevel = "high";
      else if (percentageUsed >= 25) riskLevel = "medium";
      else if (percentageUsed > 0) riskLevel = "low";

      return {
        currentXidCount,
        wraparoundThreshold,
        percentageUsed,
        riskLevel,
      };
    } catch (error) {
      this.logger.error(
        `Failed to check wraparound status: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        currentXidCount: 0,
        wraparoundThreshold: 2000000000,
        percentageUsed: 0,
        riskLevel: "none",
      };
    }
  }

  /**
   * Detect deadlocks from query data in ClickHouse.
   */
  async detectDeadlocks(
    context: AlertEvaluationContext,
  ): Promise<{ detected: boolean; count: number; details: string }> {
    try {
      const query = `
        SELECT
          sum(deadlocks) AS total_deadlocks
        FROM ${this.q(this.QUERIES_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND timestamp >= now64(3) - INTERVAL 5 MINUTE
          AND deadlocks > 0
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: {
          orgId: context.organizationId,
          instanceId: context.instanceId,
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{ total_deadlocks: string }>;

      const count = rows.length > 0 ? Number(rows[0].total_deadlocks) : 0;

      return {
        detected: count > 0,
        count,
        details: count > 0
          ? `${count} deadlock(s) detected in the last 5 minutes`
          : "No deadlocks detected",
      };
    } catch (error) {
      this.logger.warn(
        `Failed to detect deadlocks: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { detected: false, count: 0, details: "Unable to query deadlock data" };
    }
  }

  // ===========================================================================
  // Event Emission
  // ===========================================================================

  private emitAlertEvent(
    result: AlertEvaluationResult,
    context: AlertEvaluationContext,
  ): void {
    this.eventEmitter.emit("db-monitoring.alert-fired", {
      module: "db-aws-rds-postgresql",
      ruleId: result.ruleId,
      ruleName: result.ruleName,
      severity: result.severity,
      instanceId: context.instanceId,
      dbInstanceIdentifier: context.dbInstanceIdentifier,
      organizationId: context.organizationId,
      value: result.value,
      threshold: result.threshold,
      message: result.message,
      firedAt: result.evaluatedAt,
    });
  }

  // ===========================================================================
  // Utilities
  // ===========================================================================

  private compareValue(
    value: number,
    operator: AlertRuleDefinition["operator"],
    threshold: number,
  ): boolean {
    switch (operator) {
      case "gt":
        return value > threshold;
      case "gte":
        return value >= threshold;
      case "lt":
        return value < threshold;
      case "lte":
        return value <= threshold;
      case "eq":
        return value === threshold;
      default:
        return false;
    }
  }

  private parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)(m|h|s|d)$/);
    if (!match) return 5 * 60 * 1000; // default 5m

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case "s":
        return value * 1000;
      case "m":
        return value * 60 * 1000;
      case "h":
        return value * 3600 * 1000;
      case "d":
        return value * 86400 * 1000;
      default:
        return 5 * 60 * 1000;
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
  }

  /**
   * Get all registered alert rules.
   */
  static getAlertRules(): AlertRuleDefinition[] {
    return [...ALERT_RULES];
  }
}
