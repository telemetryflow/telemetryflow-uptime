import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory } from "./aws-client.factory";
import { RateLimiterService } from "./rate-limiter.service";

const RDS_METRICS = [
  "CPUUtilization", "FreeableMemory", "FreeStorageSpace",
  "DatabaseConnections", "ReadIOPS", "WriteIOPS",
  "ReadLatency", "WriteLatency", "ReadThroughput", "WriteThroughput",
  "DiskQueueDepth", "SwapUsage", "NetworkReceiveThroughput", "NetworkTransmitThroughput",
  "BinLogDiskUsage", "AbortConnector", "ActiveConnections",
];

const REPLICA_METRICS = ["ReplicaLag", "ReplicaLagMaximum"];

@Injectable()
export class CloudWatchMetricsService {
  private readonly logger = new Logger(CloudWatchMetricsService.name);

  constructor(
    private readonly clientFactory: AwsClientFactory,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  async fetchMetrics(
    credential: any,
    dbInstanceIdentifier: string,
    isReplica: boolean,
    startTime: Date,
    endTime: Date,
  ): Promise<any[]> {
    const client = await this.clientFactory.getCloudWatchClient(credential);
    const accountKey = credential.accessKeyId || credential.roleArn;
    await this.rateLimiter.acquireToken(accountKey);

    const metrics = isReplica ? [...RDS_METRICS, ...REPLICA_METRICS] : RDS_METRICS;
    const metricDataQueries = metrics.map((metricName, i) => ({
      Id: `m_${i}`,
      Label: metricName,
      MetricStat: {
        Metric: {
          Namespace: "AWS/RDS",
          MetricName: metricName,
          Dimensions: [{ Name: "DBInstanceIdentifier", Value: dbInstanceIdentifier }],
        },
        Period: 60,
        Stat: metricName.includes("Latency") ? "Maximum" : "Average",
      },
    }));

    try {
      const { GetMetricDataCommand } = await import("@aws-sdk/client-cloudwatch");
      const response = await client.send(new GetMetricDataCommand({
        MetricDataQueries: metricDataQueries,
        StartTime: startTime,
        EndTime: endTime,
        ScanBy: "TimestampAscending",
      }));

      const results: any[] = [];
      for (const result of response.MetricDataResults ?? []) {
        const label = result.Label ?? "";
        for (let i = 0; i < (result.Timestamps?.length ?? 0); i++) {
          results.push({
            metricName: label,
            value: result.Values?.[i] ?? 0,
            timestamp: result.Timestamps?.[i] ?? new Date(),
          });
        }
      }

      return results;
    } catch (error: any) {
      this.logger.error(`Failed to fetch CloudWatch metrics for ${dbInstanceIdentifier}: ${error.message}`);
      throw error;
    }
  }
}
