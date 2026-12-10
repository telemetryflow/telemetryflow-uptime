import { Injectable, Logger } from '@nestjs/common';
import {
  DynamoDBClient,
  ListTablesCommand,
  DescribeTableCommand,
  DescribeContinuousBackupsCommand,
  DescribeTimeToLiveCommand,
  DescribeTableReplicaAutoScalingCommand,
  ListTagsOfResourceCommand,
  DescribeEndpointsCommand,
} from '@aws-sdk/client-dynamodb';

export interface DynamoDBApiConfig {
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
}

@Injectable()
export class DynamoDBApiClient {
  private readonly logger = new Logger(DynamoDBApiClient.name);
  private readonly clients = new Map<string, DynamoDBClient>();

  getClient(config: DynamoDBApiConfig): DynamoDBClient {
    const key = `${config.region}:${config.accessKeyId ?? 'role'}:${config.roleArn ?? ''}`;
    let client = this.clients.get(key);
    if (!client) {
      client = new DynamoDBClient({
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

  async listTables(config: DynamoDBApiConfig): Promise<string[]> {
    const client = this.getClient(config);
    const tables: string[] = [];
    let lastEvaluated: string | undefined;

    do {
      const result = await client.send(new ListTablesCommand({ ExclusiveStartTableName: lastEvaluated }));
      tables.push(...(result.TableNames ?? []));
      lastEvaluated = result.LastEvaluatedTableName;
    } while (lastEvaluated);

    return tables;
  }

  async describeTable(config: DynamoDBApiConfig, tableName: string) {
    const client = this.getClient(config);
    const result = await client.send(new DescribeTableCommand({ TableName: tableName }));
    return result.Table;
  }

  async describeContinuousBackups(config: DynamoDBApiConfig, tableName: string) {
    const client = this.getClient(config);
    try {
      const result = await client.send(new DescribeContinuousBackupsCommand({ TableName: tableName }));
      return result.ContinuousBackupsDescription;
    } catch (error) {
      this.logger.warn(`Failed to describe continuous backups for ${tableName}: ${error}`);
      return null;
    }
  }

  async describeTimeToLive(config: DynamoDBApiConfig, tableName: string) {
    const client = this.getClient(config);
    try {
      const result = await client.send(new DescribeTimeToLiveCommand({ TableName: tableName }));
      return result.TimeToLiveDescription;
    } catch (error) {
      this.logger.warn(`Failed to describe TTL for ${tableName}: ${error}`);
      return null;
    }
  }

  async describeTableReplicaAutoScaling(config: DynamoDBApiConfig, tableName: string) {
    const client = this.getClient(config);
    try {
      const result = await client.send(new DescribeTableReplicaAutoScalingCommand({ TableName: tableName }));
      return result.TableAutoScalingDescription;
    } catch (error) {
      this.logger.warn(`Failed to describe auto-scaling for ${tableName}: ${error}`);
      return null;
    }
  }

  async listTags(config: DynamoDBApiConfig, resourceArn: string) {
    const client = this.getClient(config);
    try {
      const result = await client.send(new ListTagsOfResourceCommand({ ResourceArn: resourceArn }));
      return result.Tags ?? [];
    } catch (error) {
      this.logger.warn(`Failed to list tags for ${resourceArn}: ${error}`);
      return [];
    }
  }

  async describeContributorInsights(config: DynamoDBApiConfig, tableName: string, indexName?: string) {
    const client = this.getClient(config);
    try {
      const result = await client.send(new DescribeEndpointsCommand({ TableName: tableName }));
      return result;
    } catch (error) {
      this.logger.warn(`Failed to describe contributor insights for ${tableName}: ${error}`);
      return null;
    }
  }

  closeAll(): void {
    this.clients.clear();
  }
}
