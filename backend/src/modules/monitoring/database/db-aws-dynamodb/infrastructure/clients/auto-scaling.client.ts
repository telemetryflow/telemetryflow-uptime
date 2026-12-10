import { Injectable, Logger } from '@nestjs/common';
import {
  ApplicationAutoScalingClient,
  DescribeScalingPoliciesCommand,
  DescribeScalingActivitiesCommand,
} from '@aws-sdk/client-application-auto-scaling';

export interface DynamoDBApiConfig {
  region: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  roleArn?: string;
}

@Injectable()
export class AutoScalingClient {
  private readonly logger = new Logger(AutoScalingClient.name);

  async describeScalingPolicies(config: DynamoDBApiConfig, tableName: string) {
    const client = new ApplicationAutoScalingClient({
      region: config.region,
      credentials: config.accessKeyId ? {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey!,
      } : undefined,
    });

    try {
      const result = await client.send(new DescribeScalingPoliciesCommand({
        ServiceNamespace: 'dynamodb',
        ResourceId: `table/${tableName}`,
      }));
      return result.ScalingPolicies ?? [];
    } catch (error) {
      this.logger.warn(`Failed to describe scaling policies for ${tableName}: ${error}`);
      return [];
    }
  }

  async describeScalingActivities(config: DynamoDBApiConfig, tableName: string) {
    const client = new ApplicationAutoScalingClient({
      region: config.region,
      credentials: config.accessKeyId ? {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey!,
      } : undefined,
    });

    try {
      const result = await client.send(new DescribeScalingActivitiesCommand({
        ServiceNamespace: 'dynamodb',
        ResourceId: `table/${tableName}`,
      }));
      return result.ScalingActivities ?? [];
    } catch (error) {
      this.logger.warn(`Failed to describe scaling activities for ${tableName}: ${error}`);
      return [];
    }
  }
}
