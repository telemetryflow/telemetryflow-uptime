import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TopSlowQueryDto {
  @ApiPropertyOptional({ description: 'Query ID' })
  queryid?: number;

  @ApiPropertyOptional({ description: 'Query fingerprint' })
  fingerprint?: string;

  @ApiPropertyOptional({ description: 'Mean execution time in ms' })
  meanExecTimeMs?: number;

  @ApiPropertyOptional({ description: 'Number of calls' })
  calls?: number;

  @ApiPropertyOptional({ description: 'Instance ID' })
  instanceId?: string;

  @ApiPropertyOptional({ description: 'Instance name' })
  instanceName?: string;
}

class RecentAlertDto {
  @ApiPropertyOptional({ description: 'Alert type' })
  type?: string;

  @ApiPropertyOptional({ description: 'Alert severity' })
  severity?: string;

  @ApiPropertyOptional({ description: 'Alert message' })
  message?: string;

  @ApiPropertyOptional({ description: 'Instance ID' })
  instanceId?: string;

  @ApiPropertyOptional({ description: 'Instance name' })
  instanceName?: string;

  @ApiPropertyOptional({ description: 'Alert timestamp' })
  timestamp?: Date;
}

export class OverviewResponseDto {
  @ApiProperty({ description: 'Total number of registered instances' })
  totalInstances: number;

  @ApiProperty({ description: 'Number of healthy instances' })
  healthyCount: number;

  @ApiProperty({ description: 'Number of degraded instances' })
  degradedCount: number;

  @ApiProperty({ description: 'Number of unreachable instances' })
  unreachableCount: number;

  @ApiPropertyOptional({ description: 'Aggregate transactions per second across all instances' })
  aggregateTPS?: number;

  @ApiPropertyOptional({ description: 'Top slow queries across all instances', type: [TopSlowQueryDto] })
  topSlowQueries?: TopSlowQueryDto[];

  @ApiPropertyOptional({ description: 'Recent alerts', type: [RecentAlertDto] })
  recentAlerts?: RecentAlertDto[];
}
