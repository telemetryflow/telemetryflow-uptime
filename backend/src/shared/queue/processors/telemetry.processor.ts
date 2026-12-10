import { Injectable, Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { BaseProcessor } from "./base.processor";
import { JobData } from "../interfaces/queue.interface";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

/**
 * Telemetry Processing Job Types
 */
export enum TelemetryJobType {
  // Aggregation jobs
  AGGREGATE_METRICS_1M = "telemetry.aggregate.metrics.1m",
  AGGREGATE_METRICS_5M = "telemetry.aggregate.metrics.5m",
  AGGREGATE_METRICS_1H = "telemetry.aggregate.metrics.1h",
  AGGREGATE_METRICS_1D = "telemetry.aggregate.metrics.1d",

  // Analysis jobs
  ANALYZE_LOGS = "telemetry.analyze.logs",
  ANALYZE_TRACES = "telemetry.analyze.traces",
  ANALYZE_SERVICE_MAP = "telemetry.analyze.service_map",

  // Statistics jobs
  CALCULATE_LATENCY_PERCENTILES = "telemetry.stats.latency_percentiles",
  CALCULATE_ERROR_RATE = "telemetry.stats.error_rate",
  CALCULATE_THROUGHPUT = "telemetry.stats.throughput",

  // Maintenance jobs
  CLEANUP_EXPIRED_DATA = "telemetry.maintenance.cleanup",
  OPTIMIZE_STORAGE = "telemetry.maintenance.optimize",

  // Export jobs
  EXPORT_DATA = "telemetry.export.data",
}

const OPTIMIZABLE_TABLES = new Set([
  "metrics",
  "logs",
  "traces",
  "exemplars",
  "audit_logs",
]);

/**
 * Telemetry Processor
 * Handles asynchronous telemetry processing tasks like aggregation, analysis, and maintenance
 */
@Injectable()
export class TelemetryProcessor extends BaseProcessor {
  protected readonly logger = new Logger(TelemetryProcessor.name);
  protected readonly processorName = "TelemetryProcessor";

  constructor(private readonly clickhouseService: ClickHouseService) {
    super();
  }

  async process(job: Job<JobData>): Promise<void> {
    this.validateJobData(job);
    const correlationId = this.getCorrelationId(job);

    this.logger.debug(`Processing telemetry job ${job.id}`, {
      type: job.data.type,
      correlationId,
    });

    switch (job.data.type) {
      // Aggregation jobs
      case TelemetryJobType.AGGREGATE_METRICS_1M:
      case TelemetryJobType.AGGREGATE_METRICS_5M:
      case TelemetryJobType.AGGREGATE_METRICS_1H:
      case TelemetryJobType.AGGREGATE_METRICS_1D:
        await this.processAggregation(job);
        break;

      // Analysis jobs
      case TelemetryJobType.ANALYZE_LOGS:
        await this.analyzeLog(job);
        break;
      case TelemetryJobType.ANALYZE_TRACES:
        await this.analyzeTraces(job);
        break;
      case TelemetryJobType.ANALYZE_SERVICE_MAP:
        await this.analyzeServiceMap(job);
        break;

      // Statistics jobs
      case TelemetryJobType.CALCULATE_LATENCY_PERCENTILES:
        await this.calculateLatencyPercentiles(job);
        break;
      case TelemetryJobType.CALCULATE_ERROR_RATE:
        await this.calculateErrorRate(job);
        break;
      case TelemetryJobType.CALCULATE_THROUGHPUT:
        await this.calculateThroughput(job);
        break;

      // Maintenance jobs
      case TelemetryJobType.CLEANUP_EXPIRED_DATA:
        await this.cleanupExpiredData(job);
        break;
      case TelemetryJobType.OPTIMIZE_STORAGE:
        await this.optimizeStorage(job);
        break;

      // Export jobs
      case TelemetryJobType.EXPORT_DATA:
        await this.exportData(job);
        break;

      default:
        this.logger.warn(`Unknown telemetry job type: ${job.data.type}`);
    }

    this.onComplete(job);
  }

  private async processAggregation(job: Job<JobData>): Promise<void> {
    const { interval, startTime, endTime } = job.data.payload as {
      interval: string;
      startTime: string;
      endTime: string;
    };

    this.logger.debug(`Processing metrics aggregation`, {
      interval,
      startTime,
      endTime,
    });

    // Materialized views aggregate automatically; nothing to execute here.
    this.logger.log(
      `Manual aggregation for interval ${interval}: ${startTime} to ${endTime}`,
    );
  }

  private async analyzeLog(job: Job<JobData>): Promise<void> {
    const { logIds, analysisType } = job.data.payload as {
      logIds?: string[];
      analysisType: string;
    };

    this.logger.debug(`Analyzing logs`, {
      count: logIds?.length,
      analysisType,
    });

    try {
      const client = this.clickhouseService.getClient();

      // Analyze logs for patterns (error categorization, pattern detection)
      // SECURITY: parameterized via query_params to prevent SQL injection (was
      // raw string interpolation of logIds into the IN clause).
      const useLogIds = logIds && logIds.length > 0;
      const query = `
        SELECT
          severity_text,
          count(*) as count,
          groupArray(10)(body) as sample_messages
        FROM ${this.clickhouseService.getDatabase()}.logs
        ${useLogIds ? "WHERE id IN {ids:Array(String)}" : "WHERE timestamp >= now64(3) - INTERVAL 1 HOUR"}
        GROUP BY severity_text
        ORDER BY count DESC
        LIMIT 100
      `;

      const result = await client.query({
        query,
        query_params: useLogIds ? { ids: logIds } : undefined,
        format: "JSONEachRow",
      });
      const data = await result.json();

      this.logger.log(
        `Log analysis completed: ${data.length} severity patterns found`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to analyze logs: ${error.message}`,
        error.stack,
      );
    }
  }

  private async analyzeTraces(job: Job<JobData>): Promise<void> {
    const { traceIds, analysisType } = job.data.payload as {
      traceIds?: string[];
      analysisType: string;
    };

    this.logger.debug(`Analyzing traces`, {
      count: traceIds?.length,
      analysisType,
    });

    try {
      const client = this.clickhouseService.getClient();

      // Analyze traces for bottlenecks and critical paths
      const query = `
        SELECT
          service_name,
          span_name,
          avg(duration_ms) as avg_duration,
          quantile(0.95)(duration_ms) as p95_duration,
          countIf(status_code = 'ERROR') as error_count,
          count(*) as total_count
        FROM ${this.clickhouseService.getDatabase()}.traces
        ${traceIds?.length ? "WHERE trace_id IN {ids:Array(String)}" : "WHERE timestamp >= now64(3) - INTERVAL 1 HOUR"}
        GROUP BY service_name, span_name
        ORDER BY avg_duration DESC
        LIMIT 100
      `;

      const result = await client.query({
        query,
        query_params: traceIds?.length ? { ids: traceIds } : undefined,
        format: "JSONEachRow",
      });
      const data = await result.json();

      this.logger.log(
        `Trace analysis completed: ${data.length} span patterns analyzed`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to analyze traces: ${error.message}`,
        error.stack,
      );
    }
  }

  private async analyzeServiceMap(job: Job<JobData>): Promise<void> {
    const { organizationId, timeRange } = job.data.payload as {
      organizationId: string;
      timeRange: { from: string; to: string };
    };

    this.logger.debug(`Analyzing service map`, { organizationId, timeRange });

    try {
      const client = this.clickhouseService.getClient();

      // Build service dependency graph from traces
      const query = `
        WITH span_relationships AS (
          SELECT
            service_name as source_service,
            parent_span_id,
            span_id,
            trace_id
          FROM ${this.clickhouseService.getDatabase()}.traces
          WHERE organization_id = {organizationId:String}
            AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
            AND timestamp < parseDateTime64BestEffort({to:String}, 3)
        )
        SELECT
          s1.source_service,
          s2.source_service as target_service,
          count(*) as call_count,
          avg(s2.duration_ms) as avg_latency
        FROM span_relationships s1
        JOIN span_relationships s2 ON s1.span_id = s2.parent_span_id AND s1.trace_id = s2.trace_id
        WHERE s1.source_service != s2.source_service
        GROUP BY s1.source_service, s2.source_service
        ORDER BY call_count DESC
        LIMIT 1000
      `;

      const result = await client.query({
        query,
        query_params: { organizationId, ...timeRange },
        format: "JSONEachRow",
      });
      const data = await result.json();

      this.logger.log(
        `Service map analysis completed: ${data.length} service relationships found`,
      );

      // In production, this would store the service map in a dedicated table
      // or update the service_map_metrics table
    } catch (error) {
      this.logger.error(
        `Failed to analyze service map: ${error.message}`,
        error.stack,
      );
    }
  }

  private async calculateLatencyPercentiles(job: Job<JobData>): Promise<void> {
    const { serviceName, operationName, timeRange } = job.data.payload as {
      serviceName: string;
      operationName?: string;
      timeRange: { from: string; to: string };
    };

    this.logger.debug(`Calculating latency percentiles`, {
      serviceName,
      operationName,
    });

    try {
      const client = this.clickhouseService.getClient();

      const query = `
        SELECT
          service_name,
          ${operationName ? "span_name," : ""}
          quantile(0.50)(duration_ms) as p50,
          quantile(0.90)(duration_ms) as p90,
          quantile(0.95)(duration_ms) as p95,
          quantile(0.99)(duration_ms) as p99,
          avg(duration_ms) as avg,
          count(*) as count
        FROM ${this.clickhouseService.getDatabase()}.traces
        WHERE service_name = {serviceName:String}
          ${operationName ? `AND span_name = {operationName:String}` : ""}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp < parseDateTime64BestEffort({to:String}, 3)
        GROUP BY service_name${operationName ? ", span_name" : ""}
      `;

      const result = await client.query({
        query,
        query_params: { serviceName, operationName, ...timeRange },
        format: "JSONEachRow",
      });
      const data = await result.json();

      this.logger.log(
        `Latency percentiles calculated for ${serviceName}: ${JSON.stringify(data[0])}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to calculate latency percentiles: ${error.message}`,
        error.stack,
      );
    }
  }

  private async calculateErrorRate(job: Job<JobData>): Promise<void> {
    const { serviceName, timeRange } = job.data.payload as {
      serviceName: string;
      timeRange: { from: string; to: string };
    };

    this.logger.debug(`Calculating error rate`, { serviceName });

    try {
      const client = this.clickhouseService.getClient();

      const query = `
        SELECT
          service_name,
          countIf(status_code = 'ERROR') as error_count,
          count(*) as total_count,
          (error_count / total_count) * 100 as error_rate_percent
        FROM ${this.clickhouseService.getDatabase()}.traces
        WHERE service_name = {serviceName:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp < parseDateTime64BestEffort({to:String}, 3)
        GROUP BY service_name
      `;

      const result = await client.query({
        query,
        query_params: { serviceName, ...timeRange },
        format: "JSONEachRow",
      });
      const data = (await result.json()) as Array<{ error_rate_percent: number }>;

      this.logger.log(
        `Error rate calculated for ${serviceName}: ${data[0]?.error_rate_percent || 0}%`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to calculate error rate: ${error.message}`,
        error.stack,
      );
    }
  }

  private async calculateThroughput(job: Job<JobData>): Promise<void> {
    const { serviceName, timeRange } = job.data.payload as {
      serviceName: string;
      timeRange: { from: string; to: string };
    };

    this.logger.debug(`Calculating throughput`, { serviceName });

    try {
      const client = this.clickhouseService.getClient();

      const query = `
        SELECT
          service_name,
          count(*) as total_requests,
          dateDiff('second', min(timestamp), max(timestamp)) as duration_seconds,
          total_requests / duration_seconds as requests_per_second
        FROM ${this.clickhouseService.getDatabase()}.traces
        WHERE service_name = {serviceName:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp < parseDateTime64BestEffort({to:String}, 3)
        GROUP BY service_name
      `;

      const result = await client.query({
        query,
        query_params: { serviceName, ...timeRange },
        format: "JSONEachRow",
      });
      const data = (await result.json()) as Array<{ requests_per_second: number }>;

      this.logger.log(
        `Throughput calculated for ${serviceName}: ${data[0]?.requests_per_second || 0} req/s`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to calculate throughput: ${error.message}`,
        error.stack,
      );
    }
  }

  private async cleanupExpiredData(job: Job<JobData>): Promise<void> {
    const { dataType, retentionDays } = job.data.payload as {
      dataType: "logs" | "metrics" | "traces";
      retentionDays: number;
    };

    this.logger.debug(`Cleaning up expired ${dataType}`, { retentionDays });

    try {
      if (!["logs", "metrics", "traces"].includes(dataType)) {
        throw new Error(`Unsupported data type: ${dataType}`);
      }

      const client = this.clickhouseService.getClient();
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
      const cutoffTimestamp = cutoffDate
        .toISOString()
        .replace("T", " ")
        .replace("Z", "");

      // Note: ClickHouse TTL handles automatic cleanup
      // This is for manual cleanup or custom retention rules
      const query = `
        ALTER TABLE ${this.clickhouseService.getDatabase()}.${dataType} DELETE
        WHERE timestamp < parseDateTime64BestEffort({cutoff:String}, 3)
      `;

      await client.command({
        query,
        query_params: { cutoff: cutoffTimestamp },
      });

      this.logger.log(
        `Initiated cleanup for ${dataType} older than ${retentionDays} days (${cutoffDate.toISOString()})`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to cleanup expired data: ${error.message}`,
        error.stack,
      );
    }
  }

  private async optimizeStorage(job: Job<JobData>): Promise<void> {
    const { tables } = job.data.payload as {
      tables?: string[];
    };

    this.logger.debug(`Optimizing storage`, { tables });

    try {
      const client = this.clickhouseService.getClient();

      const tablesToOptimize = tables || [
        "metrics",
        "logs",
        "traces",
        "exemplars",
        "audit_logs",
      ];

      for (const table of tablesToOptimize) {
        if (!OPTIMIZABLE_TABLES.has(table)) {
          this.logger.warn(`Refusing to optimize unknown table: ${table}`);
          continue;
        }
        try {
          const query = `OPTIMIZE TABLE ${this.clickhouseService.getDatabase()}.${table} FINAL`;
          await client.command({ query });
          this.logger.log(`Optimized table: ${table}`);
        } catch (error) {
          this.logger.warn(
            `Failed to optimize table ${table}: ${error.message}`,
          );
        }
      }

      this.logger.log(
        `Storage optimization completed for ${tablesToOptimize.length} tables`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to optimize storage: ${error.message}`,
        error.stack,
      );
    }
  }

  private async exportData(job: Job<JobData>): Promise<void> {
    const { exportId } = job.data.payload as { exportId: string };

    // Never run SQL taken from a job payload: anything able to enqueue a job
    // would get arbitrary ClickHouse access across every tenant.
    throw new Error(`Data export is not implemented (exportId: ${exportId})`);
  }
}
