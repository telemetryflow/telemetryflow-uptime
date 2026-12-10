import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LatestMetricsSummaryDto {
  @ApiPropertyOptional({ description: 'Current connections' })
  currentConnections?: number;

  @ApiPropertyOptional({ description: 'Total connections' })
  totalConnections?: number;

  @ApiPropertyOptional({ description: 'Get commands per second' })
  getCommands?: number;

  @ApiPropertyOptional({ description: 'Set commands per second' })
  setCommands?: number;

  @ApiPropertyOptional({ description: 'Hit ratio (0-100)' })
  hitRatio?: number;

  @ApiPropertyOptional({ description: 'Used bytes' })
  usedBytes?: number;

  @ApiPropertyOptional({ description: 'Evictions total' })
  evictionsTotal?: number;

  @ApiPropertyOptional({ description: 'Uptime in seconds' })
  uptimeSeconds?: number;
}

export class InstanceResponseDto {
  @ApiProperty({ description: 'Instance ID (UUID)' })
  id: string;

  @ApiProperty({ description: 'Unique instance name' })
  name: string;

  @ApiProperty({ description: 'Instance type (always "memcache")' })
  type: string;

  @ApiProperty({ description: 'Memcache host' })
  host: string;

  @ApiProperty({ description: 'Memcache port' })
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
