import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory } from "./aws-client.factory";

@Injectable()
export class PerformanceInsightsService {
  private readonly logger = new Logger(PerformanceInsightsService.name);

  constructor(private readonly clientFactory: AwsClientFactory) {}

  async getResourceMetrics(
    credential: any,
    resourceArn: string,
    startTime: Date,
    endTime: Date,
  ): Promise<any[]> {
    const client = await this.clientFactory.getPiClient(credential);
    const { GetResourceMetricsCommand } = await import("@aws-sdk/client-pi");

    const groupByOptions = [
      { Key: "db.wait_event_type", Group: "db.wait_event_type" },
      { Key: "db.sql_tokenized", Group: "db.sql_tokenized" },
      { Key: "db.user", Group: "db.user" },
      { Key: "db.host", Group: "db.host" },
    ];

    const results: any[] = [];

    for (const groupBy of groupByOptions) {
      try {
        const response = await client.send(new GetResourceMetricsCommand({
          ServiceType: "RDS",
          Identifier: resourceArn,
          MetricQueries: [{
            Metric: "db.load.avg",
            GroupBy: { Group: groupBy.Group, Dimensions: [groupBy.Key] },
          }],
          StartTime: startTime,
          EndTime: endTime,
          PeriodInSeconds: 60,
        }));

        for (const metric of response.MetricList ?? []) {
          for (const dp of metric.DataPoints ?? []) {
            results.push({
              metric: "db.load.avg",
              dimensionGroup: groupBy.Group,
              dimensionValue: metric.Key?.Dimensions?.[groupBy.Key] ?? "total",
              value: dp.Value ?? 0,
              timestamp: dp.Timestamp ?? new Date(),
            });
          }
        }
      } catch (error: any) {
        this.logger.warn(`PI fetch for ${groupBy.Group} failed: ${error.message}`);
      }
    }

    return results;
  }
}
