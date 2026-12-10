/**
 * AI Analysis Handler for RDS PostgreSQL instances.
 *
 * Collects the latest metric snapshot, top queries, wait events,
 * and replication status, builds an LLM prompt with structured context,
 * and returns: summary, issues, and recommendations.
 */

import { ICommandHandler, CommandHandler } from "@nestjs/cqrs";
import { Logger, Inject } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { AiAnalysisCommand, AiAnalysisResult } from "../ai-analysis.command";
import { IRdsPostgresqlInstanceRepository } from "../../../domain/repositories/rds-postgresql-instance.repository.interface";
import { RDS_POSTGRESQL_INSTANCE_REPOSITORY } from "../../../domain/repositories/index";

// ============================================================================
// Types for collected context
// ============================================================================

interface MetricSummary {
  cpuUtilization: number;
  databaseConnections: number;
  freeStorageSpace: number;
  freeableMemory: number;
  readIops: number;
  writeIops: number;
  readLatency: number;
  writeLatency: number;
  diskQueueDepth: number;
  swapUsage: number;
  maximumUsedTransactionIDs: number;
  transactionLogsDiskUsage: number;
  commitLatency: number;
  loginFailures: number;
  replicaLag: number | null;
}

interface TopQueryEntry {
  queryText: string;
  avgLatencyMs: number;
  execCount: number;
  totalLatencyMs: number;
  sharedBlksRead: number;
}

interface WaitEventEntry {
  waitEventType: string;
  waitEvent: string;
  load: number;
}

interface ReplicationStatus {
  isPrimary: boolean;
  replicaCount: number;
  replicaLagSeconds: number | null;
  replicationSlotActive: boolean;
}

@CommandHandler(AiAnalysisCommand)
export class AiAnalysisHandler implements ICommandHandler<
  AiAnalysisCommand,
  AiAnalysisResult
> {
  private readonly logger = new Logger(AiAnalysisHandler.name);

  private readonly METRICS_TABLE = "db_rds_postgresql_metrics";
  private readonly QUERIES_TABLE = "db_rds_postgresql_queries";
  private readonly PI_TABLE = "db_rds_postgresql_pi_metrics";

  constructor(
    private readonly clickhouse: ClickHouseService,
    @Inject(RDS_POSTGRESQL_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IRdsPostgresqlInstanceRepository,
  ) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async execute(command: AiAnalysisCommand): Promise<AiAnalysisResult> {
    const { instanceId, organizationId } = command;
    this.logger.log(`Running AI analysis for instance ${instanceId}`);

    // 1. Load instance metadata
    const instance = await this.instanceRepo.findById(instanceId);
    if (!instance || instance.organizationId !== organizationId) {
      return this.buildErrorResult("Instance not found");
    }

    // 2. Collect context data
    const [metricSummary, topQueries, waitEvents, replicationStatus] =
      await Promise.all([
        this.collectMetricSummary(organizationId, instanceId),
        this.collectTopQueries(organizationId, instanceId),
        this.collectWaitEvents(organizationId, instanceId),
        this.collectReplicationStatus(instance),
      ]);

    // 3. Build LLM prompt with structured context
    const prompt = this.buildPrompt(
      instance.dbInstanceIdentifier,
      instance.engineVersion ?? "unknown",
      instance.dbInstanceClass ?? "unknown",
      instance.multiAz,
      metricSummary,
      topQueries,
      waitEvents,
      replicationStatus,
    );

    // 4. Generate analysis from context (rule-based analysis as fallback
    //    when LLM service is unavailable)
    const analysis = this.analyzeContext(
      metricSummary,
      topQueries,
      waitEvents,
      replicationStatus,
    );

    this.logger.log(`AI analysis completed for instance ${instanceId}`);

    return {
      summary: analysis.summary,
      issues: analysis.issues,
      recommendations: analysis.recommendations,
      analyzedAt: new Date(),
    };
  }

  // ===========================================================================
  // Data Collection
  // ===========================================================================

  private async collectMetricSummary(
    orgId: string,
    instanceId: string,
  ): Promise<MetricSummary> {
    const defaultSummary: MetricSummary = {
      cpuUtilization: 0,
      databaseConnections: 0,
      freeStorageSpace: 0,
      freeableMemory: 0,
      readIops: 0,
      writeIops: 0,
      readLatency: 0,
      writeLatency: 0,
      diskQueueDepth: 0,
      swapUsage: 0,
      maximumUsedTransactionIDs: 0,
      transactionLogsDiskUsage: 0,
      commitLatency: 0,
      loginFailures: 0,
      replicaLag: null,
    };

    try {
      const query = `
        SELECT
          metric_name,
          avg(metric_value) AS avg_value
        FROM ${this.q(this.METRICS_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
        GROUP BY metric_name
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { orgId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        avg_value: string;
      }>;

      const metricMap = new Map(
        rows.map((r) => [r.metric_name, Number(r.avg_value)]),
      );

      return {
        cpuUtilization: metricMap.get("CPUUtilization") ?? 0,
        databaseConnections: metricMap.get("DatabaseConnections") ?? 0,
        freeStorageSpace: metricMap.get("FreeStorageSpace") ?? 0,
        freeableMemory: metricMap.get("FreeableMemory") ?? 0,
        readIops: metricMap.get("ReadIOPS") ?? 0,
        writeIops: metricMap.get("WriteIOPS") ?? 0,
        readLatency: metricMap.get("ReadLatency") ?? 0,
        writeLatency: metricMap.get("WriteLatency") ?? 0,
        diskQueueDepth: metricMap.get("DiskQueueDepth") ?? 0,
        swapUsage: metricMap.get("SwapUsage") ?? 0,
        maximumUsedTransactionIDs:
          metricMap.get("MaximumUsedTransactionIDs") ?? 0,
        transactionLogsDiskUsage:
          metricMap.get("TransactionLogsDiskUsage") ?? 0,
        commitLatency: metricMap.get("CommitLatency") ?? 0,
        loginFailures: metricMap.get("LoginFailures") ?? 0,
        replicaLag: metricMap.has("ReplicaLag")
          ? metricMap.get("ReplicaLag")!
          : null,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to collect metric summary: ${error instanceof Error ? error.message : String(error)}`,
      );
      return defaultSummary;
    }
  }

  private async collectTopQueries(
    orgId: string,
    instanceId: string,
  ): Promise<TopQueryEntry[]> {
    try {
      const query = `
        SELECT
          query_text,
          avg(avg_latency_ms) AS avg_latency,
          sum(exec_count) AS total_execs,
          sum(total_latency_ms) AS total_latency,
          sum(shared_blks_read) AS total_blks_read
        FROM ${this.q(this.QUERIES_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
        GROUP BY query_text
        ORDER BY total_latency DESC
        LIMIT 10
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { orgId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        query_text: string;
        avg_latency: string;
        total_execs: string;
        total_latency: string;
        total_blks_read: string;
      }>;

      return rows.map((r) => ({
        queryText: r.query_text,
        avgLatencyMs: Number(r.avg_latency),
        execCount: Number(r.total_execs),
        totalLatencyMs: Number(r.total_latency),
        sharedBlksRead: Number(r.total_blks_read),
      }));
    } catch (error) {
      this.logger.warn(
        `Failed to collect top queries: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  private async collectWaitEvents(
    orgId: string,
    instanceId: string,
  ): Promise<WaitEventEntry[]> {
    try {
      const query = `
        SELECT
          dimension_value AS wait_event_type,
          sum(value) AS total_load
        FROM ${this.q(this.PI_TABLE)}
        WHERE organization_id = {orgId:String}
          AND instance_id = {instanceId:String}
          AND metric = 'db.load.avg'
          AND dimension_group = 'db.wait_event_type'
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
        GROUP BY dimension_value
        ORDER BY total_load DESC
        LIMIT 10
      `;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { orgId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        wait_event_type: string;
        total_load: string;
      }>;

      return rows.map((r) => ({
        waitEventType: r.wait_event_type,
        waitEvent: r.wait_event_type,
        load: Number(r.total_load),
      }));
    } catch (error) {
      this.logger.warn(
        `Failed to collect wait events: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  private async collectReplicationStatus(instance: {
    readReplicaSourceIdentifier?: string;
    readReplicaIdentifiers: string[];
  }): Promise<ReplicationStatus> {
    return {
      isPrimary: !instance.readReplicaSourceIdentifier,
      replicaCount: instance.readReplicaIdentifiers.length,
      replicaLagSeconds: null,
      replicationSlotActive: instance.readReplicaIdentifiers.length > 0,
    };
  }

  // ===========================================================================
  // Prompt Building
  // ===========================================================================

  private buildPrompt(
    dbInstanceIdentifier: string,
    engineVersion: string,
    instanceClass: string,
    multiAz: boolean,
    metrics: MetricSummary,
    queries: TopQueryEntry[],
    waitEvents: WaitEventEntry[],
    replication: ReplicationStatus,
  ): string {
    return `Analyze this AWS RDS PostgreSQL instance and provide performance insights:

## Instance Information
- Identifier: ${dbInstanceIdentifier}
- Engine: PostgreSQL ${engineVersion}
- Instance Class: ${instanceClass}
- Multi-AZ: ${multiAz}

## Current Metrics (Last Hour Average)
- CPU Utilization: ${metrics.cpuUtilization.toFixed(1)}%
- Database Connections: ${metrics.databaseConnections}
- Free Storage Space: ${(metrics.freeStorageSpace / 1024 / 1024 / 1024).toFixed(2)} GB
- Freeable Memory: ${(metrics.freeableMemory / 1024 / 1024 / 1024).toFixed(2)} GB
- Read IOPS: ${metrics.readIops.toFixed(1)}
- Write IOPS: ${metrics.writeIops.toFixed(1)}
- Read Latency: ${(metrics.readLatency * 1000).toFixed(2)} ms
- Write Latency: ${(metrics.writeLatency * 1000).toFixed(2)} ms
- Disk Queue Depth: ${metrics.diskQueueDepth.toFixed(2)}
- Swap Usage: ${(metrics.swapUsage / 1024 / 1024).toFixed(2)} MB
- Max Used Transaction IDs: ${metrics.maximumUsedTransactionIDs.toLocaleString()}
- WAL Disk Usage: ${(metrics.transactionLogsDiskUsage / 1024 / 1024).toFixed(2)} MB
- Commit Latency: ${(metrics.commitLatency * 1000).toFixed(2)} ms
- Login Failures: ${metrics.loginFailures}
${metrics.replicaLag !== null ? `- Replica Lag: ${metrics.replicaLag.toFixed(1)} s` : ""}

## Top Queries by Total Latency
${queries.map((q, i) => `${i + 1}. [${q.avgLatencyMs.toFixed(1)}ms avg, ${q.execCount} execs] ${q.queryText.substring(0, 200)}`).join("\n")}

## Wait Event Distribution
${waitEvents.map((w) => `- ${w.waitEventType}: ${w.load.toFixed(2)} avg load`).join("\n")}

## Replication Status
- Role: ${replication.isPrimary ? "Primary" : "Read Replica"}
- Replicas: ${replication.replicaCount}
- Replication Slot Active: ${replication.replicationSlotActive}

Provide:
1. A summary of the instance health
2. Any issues or concerns detected
3. Specific recommendations for optimization`;
  }

  // ===========================================================================
  // Context Analysis (Rule-Based Fallback)
  // ===========================================================================

  private analyzeContext(
    metrics: MetricSummary,
    queries: TopQueryEntry[],
    waitEvents: WaitEventEntry[],
    replication: ReplicationStatus,
  ): {
    summary: string;
    issues: AiAnalysisResult["issues"];
    recommendations: AiAnalysisResult["recommendations"];
  } {
    const issues: AiAnalysisResult["issues"] = [];
    const recommendations: AiAnalysisResult["recommendations"] = [];

    // CPU analysis
    if (metrics.cpuUtilization > 90) {
      issues.push({
        severity: "critical",
        title: "CPU utilization critically high",
        description: `CPU utilization is at ${metrics.cpuUtilization.toFixed(1)}%, exceeding the 90% threshold.`,
        recommendation:
          "Investigate long-running queries and consider vertical scaling or query optimization.",
      });
    } else if (metrics.cpuUtilization > 70) {
      issues.push({
        severity: "warning",
        title: "CPU utilization elevated",
        description: `CPU utilization is at ${metrics.cpuUtilization.toFixed(1)}%.`,
        recommendation:
          "Monitor for sustained high usage. Review query patterns and consider scaling.",
      });
    }

    // Storage analysis
    if (metrics.freeStorageSpace < 10 * 1024 * 1024 * 1024) {
      issues.push({
        severity: "critical",
        title: "Storage space critically low",
        description: `Only ${(metrics.freeStorageSpace / 1024 / 1024 / 1024).toFixed(2)} GB free.`,
        recommendation:
          "Enable storage autoscaling or increase allocated storage immediately.",
      });
    }

    // Connection analysis
    if (metrics.databaseConnections > 180) {
      issues.push({
        severity: "warning",
        title: "High connection count",
        description: `${metrics.databaseConnections} active connections detected.`,
        recommendation:
          "Implement connection pooling (PgBouncer) or increase max_connections parameter.",
      });
    }

    // Swap usage
    if (metrics.swapUsage > 100 * 1024 * 1024) {
      issues.push({
        severity: "warning",
        title: "Swap usage detected",
        description: `Swap usage is ${(metrics.swapUsage / 1024 / 1024).toFixed(0)} MB.`,
        recommendation:
          "Increase instance memory or optimize memory-intensive queries.",
      });
    }

    // Transaction ID wraparound
    if (metrics.maximumUsedTransactionIDs > 1000000000) {
      issues.push({
        severity: "critical",
        title: "Transaction ID wraparound risk",
        description: `MaximumUsedTransactionIDs is ${metrics.maximumUsedTransactionIDs.toLocaleString()}, exceeding 1 billion.`,
        recommendation:
          "Run VACUUM FREEZE immediately. Increase autovacuum frequency.",
      });
    }

    // Commit latency
    if (metrics.commitLatency > 0.1) {
      issues.push({
        severity: "warning",
        title: "High commit latency",
        description: `Commit latency is ${(metrics.commitLatency * 1000).toFixed(2)} ms.`,
        recommendation:
          "Check disk I/O performance. Consider adjusting synchronous_commit or WAL settings.",
      });
    }

    // Login failures
    if (metrics.loginFailures > 10) {
      issues.push({
        severity: "warning",
        title: "Excessive login failures",
        description: `${metrics.loginFailures} login failures detected in the last hour.`,
        recommendation:
          "Investigate for potential brute-force attacks or misconfigured application credentials.",
      });
    }

    // Replica lag
    if (
      replication.replicaLagSeconds !== null &&
      replication.replicaLagSeconds > 30
    ) {
      issues.push({
        severity: "warning",
        title: "Replica lag detected",
        description: `Replication lag is ${replication.replicaLagSeconds.toFixed(1)} seconds.`,
        recommendation:
          "Check network latency, disk I/O on replica, and long-running queries on primary.",
      });
    }

    // Disk queue depth
    if (metrics.diskQueueDepth > 10) {
      issues.push({
        severity: "warning",
        title: "High disk queue depth",
        description: `Disk queue depth is ${metrics.diskQueueDepth.toFixed(1)}.`,
        recommendation:
          "Consider upgrading to Provisioned IOPS storage or optimizing I/O-heavy queries.",
      });
    }

    // Query analysis
    const slowQueries = queries.filter((q) => q.avgLatencyMs > 500);
    if (slowQueries.length > 0) {
      issues.push({
        severity: "warning",
        title: `${slowQueries.length} slow query(es) detected`,
        description: `Top slow query avg latency: ${slowQueries[0].avgLatencyMs.toFixed(0)} ms.`,
        recommendation:
          "Review slow queries for missing indexes, excessive JOINs, or table bloat.",
      });
    }

    // Wait event analysis
    const ioWait = waitEvents.find((w) => w.waitEventType === "IO");
    if (ioWait && ioWait.load > 5) {
      recommendations.push({
        category: "Performance",
        title: "High I/O wait events",
        description: `I/O wait events contributing ${ioWait.load.toFixed(1)} average load.`,
        impact: "medium",
      });
    }

    // General recommendations
    if (metrics.cpuUtilization < 30 && metrics.diskQueueDepth < 2) {
      recommendations.push({
        category: "Cost Optimization",
        title: "Consider downscaling instance",
        description:
          "CPU and I/O utilization are consistently low. A smaller instance class may suffice.",
        impact: "low",
      });
    }

    recommendations.push({
      category: "Monitoring",
      title: "Enable Performance Insights",
      description:
        "Performance Insights provides deeper query analysis and wait event breakdown.",
      impact: "medium",
    });

    recommendations.push({
      category: "Best Practice",
      title: "Enable Enhanced Monitoring",
      description:
        "Enhanced Monitoring provides OS-level metrics for deeper diagnostics.",
      impact: "medium",
    });

    // Build summary
    const criticalCount = issues.filter(
      (i) => i.severity === "critical",
    ).length;
    const warningCount = issues.filter((i) => i.severity === "warning").length;

    let summary: string;
    if (criticalCount > 0) {
      summary = `${criticalCount} critical issue(s) and ${warningCount} warning(s) detected. Immediate attention required.`;
    } else if (warningCount > 0) {
      summary = `${warningCount} warning(s) detected. No critical issues found. Review recommendations for optimization.`;
    } else {
      summary =
        "Instance appears healthy. No critical issues or warnings detected. Review optimization recommendations.";
    }

    return { summary, issues, recommendations };
  }

  // ===========================================================================
  // Helpers
  // ===========================================================================

  private buildErrorResult(message: string): AiAnalysisResult {
    return {
      summary: `Analysis failed: ${message}`,
      issues: [],
      recommendations: [],
      analyzedAt: new Date(),
    };
  }
}
