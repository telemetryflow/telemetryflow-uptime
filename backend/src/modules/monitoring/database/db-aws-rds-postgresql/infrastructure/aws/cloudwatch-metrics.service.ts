import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory, AwsCredentialConfig } from "./aws-client.factory";
import { RateLimiterService } from "./rate-limiter.service";
import {
  GetMetricDataCommand,
  MetricDataResult,
} from "@aws-sdk/client-cloudwatch";

// ============================================================================
// RDS PostgreSQL Metric Definitions
// ============================================================================

export interface RDSPostgreSQLMetricDefinition {
  metricName: string;
  namespace: string;
  statistic: "Average" | "Sum" | "Maximum" | "Minimum" | "SampleCount";
  unit?: string;
  period: number;
}

export interface MetricDataPoint {
  timestamp: Date;
  value: number;
  metricName: string;
}

export interface MetricQueryResult {
  label: string;
  metricName: string;
  statusCode: string;
  values: Array<{ timestamp: Date; value: number }>;
}

const RDS_NAMESPACE = "AWS/RDS";

/** Standard RDS instance metrics (15) */
const STANDARD_METRICS: RDSPostgreSQLMetricDefinition[] = [
  { metricName: "CPUUtilization", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Percent", period: 60 },
  { metricName: "DatabaseConnections", namespace: RDS_NAMESPACE, statistic: "Average", period: 60 },
  { metricName: "FreeableMemory", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes", period: 60 },
  { metricName: "FreeStorageSpace", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes", period: 60 },
  { metricName: "ReadIOPS", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Count/Second", period: 60 },
  { metricName: "WriteIOPS", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Count/Second", period: 60 },
  { metricName: "ReadLatency", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Seconds", period: 60 },
  { metricName: "WriteLatency", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Seconds", period: 60 },
  { metricName: "ReadThroughput", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes/Second", period: 60 },
  { metricName: "WriteThroughput", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes/Second", period: 60 },
  { metricName: "NetworkReceiveThroughput", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes/Second", period: 60 },
  { metricName: "NetworkTransmitThroughput", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes/Second", period: 60 },
  { metricName: "DiskQueueDepth", namespace: RDS_NAMESPACE, statistic: "Average", period: 60 },
  { metricName: "SwapUsage", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes", period: 60 },
  { metricName: "BurstBalance", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Percent", period: 60 },
];

/** PostgreSQL-specific metrics (5) */
const POSTGRESQL_SPECIFIC_METRICS: RDSPostgreSQLMetricDefinition[] = [
  { metricName: "MaximumUsedTransactionIDs", namespace: RDS_NAMESPACE, statistic: "Maximum", period: 60 },
  { metricName: "TransactionLogsDiskUsage", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Bytes", period: 60 },
  { metricName: "ActiveTransactions", namespace: RDS_NAMESPACE, statistic: "Average", period: 60 },
  { metricName: "CommitLatency", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Seconds", period: 60 },
  { metricName: "LoginFailures", namespace: RDS_NAMESPACE, statistic: "Sum", period: 60 },
];

/** Replica metrics (2) */
const REPLICA_METRICS: RDSPostgreSQLMetricDefinition[] = [
  { metricName: "ReplicaLag", namespace: RDS_NAMESPACE, statistic: "Average", unit: "Seconds", period: 60 },
  { metricName: "OldestReplicationSlotLag", namespace: RDS_NAMESPACE, statistic: "Maximum", unit: "Bytes", period: 60 },
];

/** Multi-AZ metric (1) */
const MULTI_AZ_METRICS: RDSPostgreSQLMetricDefinition[] = [
  { metricName: "MultiAZStandbyReady", namespace: RDS_NAMESPACE, statistic: "Average", period: 60 },
];

/** All 23 metrics */
export const ALL_RDS_POSTGRESQL_METRICS: RDSPostgreSQLMetricDefinition[] = [
  ...STANDARD_METRICS,
  ...POSTGRESQL_SPECIFIC_METRICS,
  ...REPLICA_METRICS,
  ...MULTI_AZ_METRICS,
];

@Injectable()
export class CloudWatchMetricsService {
  private readonly logger = new Logger(CloudWatchMetricsService.name);

  constructor(
    private readonly clientFactory: AwsClientFactory,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Fetch all 23 RDS PostgreSQL metrics for a given instance.
   */
  async fetchAllMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<MetricQueryResult[]> {
    return this.fetchMetrics(
      credentialConfig,
      instanceIdentifier,
      startTime,
      endTime,
      ALL_RDS_POSTGRESQL_METRICS,
    );
  }

  /**
   * Fetch standard RDS metrics only (15 metrics).
   */
  async fetchStandardMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<MetricQueryResult[]> {
    return this.fetchMetrics(
      credentialConfig,
      instanceIdentifier,
      startTime,
      endTime,
      STANDARD_METRICS,
    );
  }

  /**
   * Fetch PostgreSQL-specific metrics (5 metrics).
   */
  async fetchPostgreSQLMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<MetricQueryResult[]> {
    return this.fetchMetrics(
      credentialConfig,
      instanceIdentifier,
      startTime,
      endTime,
      POSTGRESQL_SPECIFIC_METRICS,
    );
  }

  /**
   * Fetch replica metrics (2 metrics).
   */
  async fetchReplicaMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<MetricQueryResult[]> {
    return this.fetchMetrics(
      credentialConfig,
      instanceIdentifier,
      startTime,
      endTime,
      REPLICA_METRICS,
    );
  }

  /**
   * Fetch specified metrics with exponential backoff retry.
   */
  private async fetchMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
    metrics: RDSPostgreSQLMetricDefinition[],
  ): Promise<MetricQueryResult[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getCloudWatchClient(credentialConfig);

    // Build MetricDataQueries (max 100 per request)
    const metricDataQueries = metrics.map((m, idx) => ({
      Id: `m_${idx}`,
      Label: `${m.metricName}`,
      MetricStat: {
        Metric: {
          Namespace: m.namespace,
          MetricName: m.metricName,
          Dimensions: [
            {
              Name: "DBInstanceIdentifier",
              Value: instanceIdentifier,
            },
          ],
        },
        Period: m.period,
        Stat: m.statistic,
      },
    }));

    // Split into chunks of 100 (API limit)
    const chunks: typeof metricDataQueries[] = [];
    for (let i = 0; i < metricDataQueries.length; i += 100) {
      chunks.push(metricDataQueries.slice(i, i + 100));
    }

    const allResults: MetricQueryResult[] = [];

    for (const chunk of chunks) {
      const results = await this.executeWithRetry(
        client,
        {
          MetricDataQueries: chunk,
          StartTime: startTime,
          EndTime: endTime,
        },
        accountKey,
      );

      for (const result of results) {
        const metricDef = metrics.find(
          (_, idx) => `m_${idx}` === result.Id,
        );
        if (metricDef) {
          allResults.push({
            label: result.Label ?? metricDef.metricName,
            metricName: metricDef.metricName,
            statusCode: result.StatusCode ?? "Complete",
            values: (result.Values ?? []).map((v, i) => ({
              timestamp: result.Timestamps?.[i] ?? new Date(),
              value: v,
            })),
          });
        }
      }
    }

    return allResults;
  }

  /**
   * Execute CloudWatch GetMetricData with exponential backoff.
   */
  private async executeWithRetry(
    client: import("@aws-sdk/client-cloudwatch").CloudWatchClient,
    params: {
      MetricDataQueries: Array<{
        Id: string;
        Label?: string;
        MetricStat: {
          Metric: {
            Namespace: string;
            MetricName: string;
            Dimensions: Array<{ Name: string; Value: string }>;
          };
          Period: number;
          Stat: string;
        };
      }>;
      StartTime: Date;
      EndTime: Date;
    },
    accountKey: string,
    maxRetries: number = 3,
  ): Promise<MetricDataResult[]> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        await this.rateLimiter.acquireToken(accountKey);

        const response = await client.send(
          new GetMetricDataCommand(params),
        );

        const results = response.MetricDataResults ?? [];

        // Handle pagination via NextToken
        if (response.NextToken) {
          let nextToken = response.NextToken;
          while (nextToken) {
            await this.rateLimiter.acquireToken(accountKey);
            const nextResponse = await client.send(
              new GetMetricDataCommand({
                ...params,
                NextToken: nextToken,
              }),
            );
            results.push(...(nextResponse.MetricDataResults ?? []));
            nextToken = nextResponse.NextToken ?? "";
          }
        }

        return results;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check for throttling
        const isThrottled =
          lastError.name === "Throttling" ||
          lastError.name === "RequestLimitExceeded" ||
          (lastError.message && lastError.message.includes("rate exceeded"));

        if (isThrottled && attempt < maxRetries) {
          const backoffMs = Math.pow(2, attempt) * 1000 + Math.random() * 500;
          this.logger.warn(
            `CloudWatch throttled (attempt ${attempt + 1}/${maxRetries}), retrying in ${Math.round(backoffMs)}ms`,
          );
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }

        this.logger.error(
          `CloudWatch GetMetricData failed after ${attempt + 1} attempts: ${lastError.message}`,
        );
        throw lastError;
      }
    }

    throw lastError;
  }

  /**
   * Get the list of all 23 metric names.
   */
  static getAllMetricNames(): string[] {
    return ALL_RDS_POSTGRESQL_METRICS.map((m) => m.metricName);
  }

  /**
   * Get metric definitions grouped by category.
   */
  static getMetricsByCategory(): {
    standard: RDSPostgreSQLMetricDefinition[];
    postgresql: RDSPostgreSQLMetricDefinition[];
    replica: RDSPostgreSQLMetricDefinition[];
    multiAZ: RDSPostgreSQLMetricDefinition[];
  } {
    return {
      standard: STANDARD_METRICS,
      postgresql: POSTGRESQL_SPECIFIC_METRICS,
      replica: REPLICA_METRICS,
      multiAZ: MULTI_AZ_METRICS,
    };
  }
}
