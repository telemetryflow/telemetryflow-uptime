import { Injectable, Logger } from '@nestjs/common';
import {
  CloudWatchClient,
  GetMetricDataCommand,
  MetricDataQuery,
  MetricDataResult,
} from '@aws-sdk/client-cloudwatch';

export interface DynamoDBApiConfig {
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
}

export interface CloudWatchMetricDataPoint {
  timestamp: Date;
  value: number;
  metricName: string;
  tableName?: string;
  indexName?: string;
  stat: string;
}

const DYNAMODB_TABLE_METRICS = [
  'ConsumedReadCapacityUnits',
  'ConsumedWriteCapacityUnits',
  'ProvisionedReadCapacityUnits',
  'ProvisionedWriteCapacityUnits',
  'ReadThrottleEvents',
  'WriteThrottleEvents',
  'SystemErrors',
  'UserErrors',
  'SuccessfulRequestLatency',
  'ReturnedItemCount',
  'ReturnedBytes',
  'ConditionalCheckFailedRequests',
  'OnlineStoreLatency',
  'OnlineStoreRequestThrottleCount',
];

const DYNAMODB_GSI_METRICS = [
  'ConsumedReadCapacityUnits',
  'ConsumedWriteCapacityUnits',
  'ProvisionedReadCapacityUnits',
  'ProvisionedWriteCapacityUnits',
  'ReadThrottleEvents',
  'WriteThrottleEvents',
];

@Injectable()
export class CloudWatchDynamoDBClient {
  private readonly logger = new Logger(CloudWatchDynamoDBClient.name);
  private readonly clients = new Map<string, CloudWatchClient>();

  getClient(config: DynamoDBApiConfig): CloudWatchClient {
    const key = `${config.region}:${config.accessKeyId ?? 'role'}:${config.roleArn ?? ''}`;
    let client = this.clients.get(key);
    if (!client) {
      client = new CloudWatchClient({
        region: config.region,
        credentials: config.accessKeyId ? {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey!,
        } : undefined,
      });
      this.clients.set(key, client);
    }
    return client;
  }

  async getTableMetrics(
    config: DynamoDBApiConfig,
    tableNames: string[],
    metrics: string[],
    startTime: Date,
    endTime: Date,
    period = 60,
  ): Promise<CloudWatchMetricDataPoint[]> {
    const client = this.getClient(config);
    const queries: MetricDataQuery[] = [];
    let idx = 0;

    for (const table of tableNames) {
      for (const metric of metrics) {
        for (const stat of ['Sum', 'Average', 'Maximum', 'Minimum']) {
          queries.push({
            Id: `m${idx++}`,
            Label: `${table}/${metric}/${stat}`,
            MetricStat: {
              Metric: {
                Namespace: 'AWS/DynamoDB',
                MetricName: metric,
                Dimensions: [{ Name: 'TableName', Value: table }],
              },
              Period: period,
              Stat: stat,
            },
          });
        }
      }
    }

    return this.batchGetMetricData(client, queries, startTime, endTime);
  }

  async getGSIMetrics(
    config: DynamoDBApiConfig,
    tableName: string,
    gsiNames: string[],
    metrics: string[],
    startTime: Date,
    endTime: Date,
    period = 60,
  ): Promise<CloudWatchMetricDataPoint[]> {
    const client = this.getClient(config);
    const queries: MetricDataQuery[] = [];
    let idx = 0;

    for (const gsi of gsiNames) {
      for (const metric of metrics) {
        for (const stat of ['Sum', 'Average', 'Maximum']) {
          queries.push({
            Id: `g${idx++}`,
            Label: `${tableName}/${gsi}/${metric}/${stat}`,
            MetricStat: {
              Metric: {
                Namespace: 'AWS/DynamoDB',
                MetricName: metric,
                Dimensions: [
                  { Name: 'TableName', Value: tableName },
                  { Name: 'GlobalSecondaryIndexName', Value: gsi },
                ],
              },
              Period: period,
              Stat: stat,
            },
          });
        }
      }
    }

    return this.batchGetMetricData(client, queries, startTime, endTime);
  }

  async getAccountMetrics(
    config: DynamoDBApiConfig,
    startTime: Date,
    endTime: Date,
    period = 60,
  ): Promise<CloudWatchMetricDataPoint[]> {
    const client = this.getClient(config);
    const metrics = [
      { name: 'AccountMaxReads', stat: 'Maximum' },
      { name: 'AccountMaxWrites', stat: 'Maximum' },
      { name: 'AccountProvisionedReadCapacityUtilization', stat: 'Average' },
      { name: 'AccountProvisionedWriteCapacityUtilization', stat: 'Average' },
    ];

    const queries: MetricDataQuery[] = metrics.map((m, i) => ({
      Id: `a${i}`,
      Label: `Account/${m.name}/${m.stat}`,
      MetricStat: {
        Metric: {
          Namespace: 'AWS/DynamoDB',
          MetricName: m.name,
        },
        Period: period,
        Stat: m.stat,
      },
    }));

    return this.batchGetMetricData(client, queries, startTime, endTime);
  }

  private async batchGetMetricData(
    client: CloudWatchClient,
    queries: MetricDataQuery[],
    startTime: Date,
    endTime: Date,
  ): Promise<CloudWatchMetricDataPoint[]> {
    const BATCH_SIZE = 50;
    const allPoints: CloudWatchMetricDataPoint[] = [];

    for (let i = 0; i < queries.length; i += BATCH_SIZE) {
      const batch = queries.slice(i, i + BATCH_SIZE);
      try {
        const result = await client.send(new GetMetricDataCommand({
          MetricDataQueries: batch,
          StartTime: startTime,
          EndTime: endTime,
        }));

        for (const md of result.MetricDataResults ?? []) {
          const label = md.Label ?? '';
          const parts = label.split('/');
          const [tableName, metricPart, stat] = parts;
          const isGSI = parts.length > 3;
          const indexName = isGSI ? parts[1] : undefined;

          for (let t = 0; t < (md.Timestamps?.length ?? 0); t++) {
            allPoints.push({
              timestamp: md.Timestamps![t],
              value: md.Values![t],
              metricName: metricPart ?? md.Label ?? 'unknown',
              tableName: isGSI ? tableName : tableName,
              indexName,
              stat: stat ?? 'Sum',
            });
          }
        }
      } catch (error) {
        this.logger.warn(`CloudWatch batch query failed: ${error}`);
      }
    }

    return allPoints;
  }

  closeAll(): void {
    this.clients.clear();
  }
}
