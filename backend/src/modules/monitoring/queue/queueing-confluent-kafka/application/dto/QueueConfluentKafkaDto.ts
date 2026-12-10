import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LatestMetricsSummaryDto {
  @ApiPropertyOptional({ description: 'Brokers online' })
  brokersOnline?: number;

  @ApiPropertyOptional({ description: 'Active consumers' })
  activeConsumers?: number;

  @ApiPropertyOptional({ description: 'Active producers' })
  activeProducers?: number;

  @ApiPropertyOptional({ description: 'Messages in per second' })
  messagesInPerSec?: number;

  @ApiPropertyOptional({ description: 'Bytes in per second' })
  bytesInPerSec?: number;

  @ApiPropertyOptional({ description: 'Bytes out per second' })
  bytesOutPerSec?: number;

  @ApiPropertyOptional({ description: 'Under-replicated partitions' })
  underReplicatedPartitions?: number;

  @ApiPropertyOptional({ description: 'Offline partitions' })
  offlinePartitions?: number;

  @ApiPropertyOptional({ description: 'Uptime in seconds' })
  uptimeSeconds?: number;
}

export class InstanceResponseDto {
  @ApiProperty({ description: 'Instance ID (UUID)' })
  id: string;

  @ApiProperty({ description: 'Unique instance name' })
  name: string;

  @ApiProperty({ description: 'Instance type (always "confluent-kafka")' })
  type: string;

  @ApiProperty({ description: 'Confluent Kafka host' })
  host: string;

  @ApiProperty({ description: 'Confluent Kafka port' })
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
