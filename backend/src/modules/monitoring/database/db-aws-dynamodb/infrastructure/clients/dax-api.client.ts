import { Injectable, Logger } from '@nestjs/common';
import { CloudWatchClient, GetMetricDataCommand, MetricDataQuery } from '@aws-sdk/client-cloudwatch';

export interface DynamoDBApiConfig {
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
}

@Injectable()
export class DAXApiClient {
  private readonly logger = new Logger(DAXApiClient.name);

  async describeClusters(_config: DynamoDBApiConfig) {
    this.logger.warn('DAX describeClusters is not available: @aws-sdk/client-dax is not installed. Returning empty list.');
    return [];
  }

  async getDAXMetrics(
    config: DynamoDBApiConfig,
    clusterName: string,
    startTime: Date,
    endTime: Date,
    period = 60,
  ) {
    const cwClient = new CloudWatchClient({
      region: config.region,
      credentials: config.accessKeyId ? {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey!,
      } : undefined,
    });

    const metrics = [
      'CPUUtilization',
      'NetworkBytesIn',
      'NetworkBytesOut',
      'CacheHitRate',
      'ItemCacheHits',
      'ItemCacheMisses',
      'QueryCacheHits',
      'QueryCacheMisses',
      'ScanCacheHits',
      'ScanCacheMisses',
      'GetItemRequestCount',
      'BatchGetItemRequestCount',
      'QueryRequestCount',
      'ScanRequestCount',
      'PutItemRequestCount',
      'UpdateItemRequestCount',
      'DeleteItemRequestCount',
      'BatchWriteItemRequestCount',
      'TransactGetItemsRequestCount',
      'TransactWriteItemsRequestCount',
      'TotalRequestCount',
      'ErrorRequestCount',
      'FaultRequestCount',
      'ClientConnections',
    ];

    const queries: MetricDataQuery[] = metrics.map((metric, i) => ({
      Id: `dax${i}`,
      Label: `${clusterName}/${metric}`,
      MetricStat: {
        Metric: {
          Namespace: 'AWS/DAX',
          MetricName: metric,
          Dimensions: [{ Name: 'ClusterId', Value: clusterName }],
        },
        Period: period,
        Stat: metric === 'CPUUtilization' || metric === 'CacheHitRate' ? 'Average' : 'Sum',
      },
    }));

    try {
      const result = await cwClient.send(new GetMetricDataCommand({
        MetricDataQueries: queries,
        StartTime: startTime,
        EndTime: endTime,
      }));

      return (result.MetricDataResults ?? []).map((md) => ({
        metricName: (md.Label ?? '').split('/')[1] ?? md.Label ?? 'unknown',
        timestamps: md.Timestamps ?? [],
        values: md.Values ?? [],
      }));
    } catch (error) {
      this.logger.warn(`Failed to get DAX metrics for ${clusterName}: ${error}`);
      return [];
    }
  }
}
