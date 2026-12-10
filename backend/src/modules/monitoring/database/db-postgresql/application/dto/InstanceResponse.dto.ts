import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LatestMetricsSummaryDto {
  @ApiPropertyOptional({ description: 'Current connections count' })
  connections?: number;

  @ApiPropertyOptional({ description: 'Transactions per second' })
  tps?: number;

  @ApiPropertyOptional({ description: 'Buffer cache hit ratio (0-100)' })
  bufferHitRatio?: number;

  @ApiPropertyOptional({ description: 'Average query latency in ms' })
  avgQueryLatencyMs?: number;

  @ApiPropertyOptional({ description: 'Replication lag in seconds (if standby)' })
  replicationLagSeconds?: number;

  @ApiPropertyOptional({ description: 'Uptime in seconds' })
  uptimeSeconds?: number;
}

export class InstanceResponseDto {
  @ApiProperty({ description: 'Instance ID (UUID)' })
  id: string;

  @ApiProperty({ description: 'Unique instance name' })
  name: string;

  @ApiPropertyOptional({ description: 'Human-readable display name' })
  displayName?: string;

  @ApiProperty({ description: 'Instance type (always "postgresql")' })
  type: string;

  @ApiPropertyOptional({ description: 'PostgreSQL version string' })
  version?: string;

  @ApiProperty({ description: 'Database host' })
  host: string;

  @ApiProperty({ description: 'Database port' })
  port: number;

  @ApiProperty({ description: 'Database user' })
  user: string;

  @ApiProperty({ description: 'Default database name' })
  dbname: string;

  @ApiProperty({ description: 'SSL mode' })
  sslmode: string;

  @ApiPropertyOptional({ description: 'Cloud provider' })
  provider?: string;

  @ApiPropertyOptional({ description: 'Cloud region' })
  region?: string;

  @ApiProperty({ description: 'Instance health status' })
  status: string;

  @ApiPropertyOptional({ description: 'Last time the instance was seen' })
  lastSeenAt?: Date;

  @ApiPropertyOptional({ description: 'Collection configuration' })
  collectionConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Tags', type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Latest metrics summary' })
  latestMetrics?: LatestMetricsSummaryDto;

  @ApiProperty({ description: 'Creation timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Last update timestamp' })
  updatedAt: Date;
}
