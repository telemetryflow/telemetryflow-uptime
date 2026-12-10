import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LatestMetricsSummaryDto {
  @ApiPropertyOptional({ description: 'Open connections' })
  connections?: number;

  @ApiPropertyOptional({ description: 'Open channels' })
  channels?: number;

  @ApiPropertyOptional({ description: 'Active consumers' })
  consumers?: number;

  @ApiPropertyOptional({ description: 'Total queues' })
  queuesTotal?: number;

  @ApiPropertyOptional({ description: 'Messages ready to deliver' })
  messagesReady?: number;

  @ApiPropertyOptional({ description: 'Messages unacknowledged' })
  messagesUnacknowledged?: number;

  @ApiPropertyOptional({ description: 'Total messages' })
  messagesTotal?: number;

  @ApiPropertyOptional({ description: 'Publish rate (msgs/sec)' })
  publishRate?: number;

  @ApiPropertyOptional({ description: 'Deliver rate (msgs/sec)' })
  deliverRate?: number;

  @ApiPropertyOptional({ description: 'Memory used in bytes' })
  memoryUsedBytes?: number;

  @ApiPropertyOptional({ description: 'Uptime in seconds' })
  uptimeSeconds?: number;
}

export class InstanceResponseDto {
  @ApiProperty({ description: 'Instance ID (UUID)' })
  id: string;

  @ApiProperty({ description: 'Unique instance name' })
  name: string;

  @ApiProperty({ description: 'Instance type (always "rabbitmq")' })
  type: string;

  @ApiProperty({ description: 'RabbitMQ host' })
  host: string;

  @ApiProperty({ description: 'RabbitMQ port' })
  port: number;

  @ApiProperty({ description: 'Instance health status' })
  status: string;

  @ApiPropertyOptional({ description: 'Connection configuration (sensitive fields masked)' })
  connectionConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Last time the instance was seen' })
  lastSeenAt?: Date;

  @ApiPropertyOptional({ description: 'Latest metrics summary' })
  latestMetrics?: LatestMetricsSummaryDto;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Last update timestamp' })
  updatedAt: Date;
}

export class MetricsRequestDto {
  @ApiProperty({ description: 'Metric names to query', type: [String] })
  metricNames: string[];

  @ApiProperty({ description: 'Start time (ISO 8601)' })
  from: string;

  @ApiProperty({ description: 'End time (ISO 8601)' })
  to: string;

  @ApiPropertyOptional({ description: 'Aggregation step in seconds' })
  step?: number;

  @ApiPropertyOptional({ description: 'Timezone for time-based grouping (IANA)' })
  timezone?: string;
}
