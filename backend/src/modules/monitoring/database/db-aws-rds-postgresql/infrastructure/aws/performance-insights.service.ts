import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory, AwsCredentialConfig } from "./aws-client.factory";
import { RateLimiterService } from "./rate-limiter.service";
import {
  GetResourceMetricsCommand,
  DescribeDimensionKeysCommand,
  GetDimensionKeyDetailsCommand,
} from "@aws-sdk/client-pi";

// ============================================================================
// Performance Insights Types
// ============================================================================

/** PostgreSQL-specific PI dimensions */
export const POSTGRESQL_DIMENSIONS = {
  SQL: "db.sql",
  USER: "db.user",
  HOST: "db.host",
  DATABASE: "db.database",
  WAIT_EVENT_TYPE: "db.wait_event_type",
  WAIT_EVENT: "db.wait_event",
} as const;

/** PostgreSQL wait event categories */
export const POSTGRESQL_WAIT_EVENTS = {
  CPU: "CPU",
  IO: "IO",
  LOCK: "Lock",
  LWLock: "LWLock",
  BUFFER_PIN: "BufferPin",
  ACTIVITY: "Activity",
  CLIENT: "Client",
  EXTENSION: "Extension",
} as const;

export interface PIMetricQuery {
  metric: string;
  groupBy?: string;
  additionalDimensions?: Record<string, string>;
}

export interface PIMetricResult {
  key: string;
  metricName: string;
  dimensionGroup?: string;
  dimensionValue?: string;
  dataPoints: Array<{
    timestamp: Date;
    value: number;
  }>;
}

export interface PITopQuery {
  queryDigest: string;
  queryText: string;
  dbUser?: string;
  database?: string;
  totalLoad: number;
  avgLatencyMs: number;
  executions: number;
  waitEvents: Array<{
    waitEventType: string;
    waitEvent: string;
    load: number;
  }>;
}

export interface PIWaitEventSummary {
  waitEventType: string;
  waitEvent: string;
  totalLoad: number;
  percentage: number;
}

/** Default PI metric queries for PostgreSQL */
export const DEFAULT_PI_METRICS: PIMetricQuery[] = [
  { metric: "db.load.avg" },
  { metric: "db.load.avg", groupBy: POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE },
  { metric: "db.load.avg", groupBy: POSTGRESQL_DIMENSIONS.SQL },
  { metric: "db.load.avg", groupBy: POSTGRESQL_DIMENSIONS.USER },
  { metric: "db.load.avg", groupBy: POSTGRESQL_DIMENSIONS.HOST },
  { metric: "db.Transactions.avg", groupBy: POSTGRESQL_DIMENSIONS.DATABASE },
];

@Injectable()
export class PerformanceInsightsService {
  private readonly logger = new Logger(PerformanceInsightsService.name);

  /** Default PI service identifier for RDS */
  private readonly SERVICE_TYPE = "RDS";

  constructor(
    private readonly clientFactory: AwsClientFactory,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Fetch Performance Insights metrics for an RDS PostgreSQL instance.
   */
  async getResourceMetrics(
    credentialConfig: AwsCredentialConfig,
    resourceArn: string,
    metricQueries: PIMetricQuery[],
    startTime: Date,
    endTime: Date,
  ): Promise<PIMetricResult[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getPIClient(credentialConfig);

    // Build PI metric queries
    const formattedQueries = metricQueries.map((q, idx) => {
      const metricParts = [`metric=${q.metric}`];
      if (q.groupBy) {
        metricParts.push(`group_by=${q.groupBy}`);
      }
      if (q.additionalDimensions) {
        for (const [key, value] of Object.entries(q.additionalDimensions)) {
          metricParts.push(`dimensions=${key}:${value}`);
        }
      }
      return {
        Metric: metricParts.join(","),
      };
    });

    try {
      const result = await client.send(
        new GetResourceMetricsCommand({
          ServiceType: this.SERVICE_TYPE,
          Identifier: resourceArn,
          MetricQueries: formattedQueries,
          StartTime: startTime,
          EndTime: endTime,
          PeriodInSeconds: 60,
        }),
      );

      return (result.MetricList ?? []).map((metric) => {
        const key = metric.Key?.Metric ?? "";
        const metricName = this.extractMetricName(key);
        const dimensionGroup = this.extractDimensionGroup(key);
        const dimensionValue = metric.Key?.Dimensions?.["db.sql"]
          ?? metric.Key?.Dimensions?.["db.user"]
          ?? metric.Key?.Dimensions?.["db.host"]
          ?? metric.Key?.Dimensions?.["db.database"]
          ?? metric.Key?.Dimensions?.["db.wait_event_type"]
          ?? metric.Key?.Dimensions?.["db.wait_event"]
          ?? undefined;

        return {
          key,
          metricName,
          dimensionGroup,
          dimensionValue,
          dataPoints: (metric.DataPoints ?? []).map((dp) => ({
            timestamp: dp.Timestamp ?? new Date(),
            value: dp.Value ?? 0,
          })),
        };
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Performance Insights getResourceMetrics failed for ${resourceArn}: ${message}`,
      );
      throw error;
    }
  }

  /**
   * Fetch top SQL queries by load for an RDS PostgreSQL instance.
   */
  async getTopQueries(
    credentialConfig: AwsCredentialConfig,
    resourceArn: string,
    startTime: Date,
    endTime: Date,
    limit: number = 25,
  ): Promise<PITopQuery[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getPIClient(credentialConfig);

    try {
      // Get top SQL by average load
      const result = await client.send(
        new DescribeDimensionKeysCommand({
          ServiceType: this.SERVICE_TYPE,
          Identifier: resourceArn,
          StartTime: startTime,
          EndTime: endTime,
          Metric: "db.load.avg",
          GroupBy: {
            Group: POSTGRESQL_DIMENSIONS.SQL,
            Dimensions: [POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE, POSTGRESQL_DIMENSIONS.USER],
            Limit: limit,
          },
        }),
      );

      return (result.Keys ?? []).map((key) => {
        const dimensions = key.Dimensions ?? {};
        return {
          queryDigest: key.Dimensions?.["query_digest"] ?? "",
          queryText: key.Dimensions?.["query_text"] ?? "",
          dbUser: dimensions[POSTGRESQL_DIMENSIONS.USER],
          totalLoad: key.Total ?? 0,
          avgLatencyMs: 0, // Calculated separately from metric data
          executions: key.Total ?? 0,
          waitEvents: Object.entries(dimensions)
            .filter(([k]) => k === POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE)
            .map(([_, value]) => ({
              waitEventType: value ?? "",
              waitEvent: "",
              load: key.Partitions?.[0] ?? 0,
            })),
        };
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Performance Insights getTopQueries failed for ${resourceArn}: ${message}`,
      );
      throw error;
    }
  }

  /**
   * Fetch wait event distribution for an RDS PostgreSQL instance.
   */
  async getWaitEvents(
    credentialConfig: AwsCredentialConfig,
    resourceArn: string,
    startTime: Date,
    endTime: Date,
  ): Promise<PIWaitEventSummary[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getPIClient(credentialConfig);

    try {
      const result = await client.send(
        new DescribeDimensionKeysCommand({
          ServiceType: this.SERVICE_TYPE,
          Identifier: resourceArn,
          StartTime: startTime,
          EndTime: endTime,
          Metric: "db.load.avg",
          GroupBy: {
            Group: POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE,
            Dimensions: [POSTGRESQL_DIMENSIONS.WAIT_EVENT],
            Limit: 50,
          },
        }),
      );

      const totalLoad =
        result.Keys?.reduce((sum, k) => sum + (k.Total ?? 0), 0) ?? 1;

      return (result.Keys ?? []).map((key) => {
        const dimensions = key.Dimensions ?? {};
        return {
          waitEventType: dimensions[POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE] ?? "",
          waitEvent: dimensions[POSTGRESQL_DIMENSIONS.WAIT_EVENT] ?? "",
          totalLoad: key.Total ?? 0,
          percentage: ((key.Total ?? 0) / totalLoad) * 100,
        };
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Performance Insights getWaitEvents failed for ${resourceArn}: ${message}`,
      );
      throw error;
    }
  }

  /**
   * Get dimension key details (e.g., full SQL text from digest).
   */
  async getDimensionKeyDetails(
    credentialConfig: AwsCredentialConfig,
    resourceArn: string,
    groupId: string,
    dimensionName: string,
    requestedDimensions: string[],
  ): Promise<Record<string, string>> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getPIClient(credentialConfig);

    try {
      const result = await client.send(
        new GetDimensionKeyDetailsCommand({
          ServiceType: this.SERVICE_TYPE,
          Identifier: resourceArn,
          Group: groupId,
          GroupIdentifier: dimensionName,
          RequestedDimensions: requestedDimensions,
        }),
      );

      const details: Record<string, string> = {};
      for (const dim of result.Dimensions ?? []) {
        if (dim.Dimension && dim.Value) {
          details[dim.Dimension] = dim.Value;
        }
      }
      return details;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Performance Insights getDimensionKeyDetails failed: ${message}`,
      );
      return {};
    }
  }

  /**
   * Extract the metric name from a PI metric key string.
   * e.g., "metric=db.load.avg,group_by=db.sql" => "db.load.avg"
   */
  private extractMetricName(key: string): string {
    const metricMatch = key.match(/metric=([^,]+)/);
    return metricMatch ? metricMatch[1] : key;
  }

  /**
   * Extract the group_by dimension from a PI metric key string.
   * e.g., "metric=db.load.avg,group_by=db.sql" => "db.sql"
   */
  private extractDimensionGroup(key: string): string | undefined {
    const groupMatch = key.match(/group_by=([^,]+)/);
    return groupMatch ? groupMatch[1] : undefined;
  }
}
