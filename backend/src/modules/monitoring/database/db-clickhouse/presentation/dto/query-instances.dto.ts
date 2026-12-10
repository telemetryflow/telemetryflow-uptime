import {
  IsString, IsInt, IsOptional, IsObject, Min, Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInstanceDto {
  @ApiProperty({ description: 'Instance display name', example: 'prod-ch-01' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'ClickHouse hostname or IP', example: 'ch-cluster.internal' })
  @IsString()
  host: string;

  @ApiPropertyOptional({ description: 'HTTP port', default: 8123, example: 8123 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  httpPort?: number = 8123;

  @ApiPropertyOptional({ description: 'Native TCP port', default: 9000, example: 9000 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  nativePort?: number = 9000;

  @ApiPropertyOptional({ description: 'ClickHouse cluster name', example: 'prod_cluster' })
  @IsOptional() @IsString()
  clusterName?: string;

  @ApiPropertyOptional({ description: 'Instance metadata', example: {} })
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateClickhouseInstanceDto {
  @ApiPropertyOptional({ description: 'Instance display name' })
  @IsOptional() @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'ClickHouse hostname or IP' })
  @IsOptional() @IsString()
  host?: string;

  @ApiPropertyOptional({ description: 'HTTP port' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  httpPort?: number;

  @ApiPropertyOptional({ description: 'Native TCP port' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  nativePort?: number;

  @ApiPropertyOptional({ description: 'ClickHouse cluster name' })
  @IsOptional() @IsString()
  clusterName?: string;

  @ApiPropertyOptional({ description: 'Instance metadata' })
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}

export class QueryInstancesDto {
  @ApiPropertyOptional({ description: 'Page number', default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Items per page', default: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Filter by status' })
  @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by cluster name' })
  @IsOptional() @IsString()
  clusterName?: string;

  @ApiPropertyOptional({ description: 'Sort field', default: 'createdAt' })
  @IsOptional() @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ description: 'Sort direction', enum: ['ASC', 'DESC'], default: 'DESC' })
  @IsOptional() @IsString()
  sortOrder?: 'ASC' | 'DESC';
}

export class MetricsQueryDto {
  @ApiPropertyOptional({ description: 'Comma-separated metric names' })
  @IsOptional() @IsString()
  metric_names?: string;

  @ApiPropertyOptional({ description: 'Start time (ISO 8601)', example: '2025-01-01T00:00:00Z' })
  @IsOptional() @IsString()
  from?: string;

  @ApiPropertyOptional({ description: 'End time (ISO 8601)', example: '2025-01-01T01:00:00Z' })
  @IsOptional() @IsString()
  to?: string;

  @ApiPropertyOptional({ description: 'Aggregation step', enum: ['60', '1h', '1d'], default: '60' })
  @IsOptional() @IsString()
  step?: string;
}

export class QueriesQueryDto {
  @ApiPropertyOptional({ description: 'Start time (ISO 8601)' })
  @IsOptional() @IsString()
  from?: string;

  @ApiPropertyOptional({ description: 'End time (ISO 8601)' })
  @IsOptional() @IsString()
  to?: string;

  @ApiPropertyOptional({ description: 'Query kind filter (SELECT, INSERT, etc.)' })
  @IsOptional() @IsString()
  query_kind?: string;

  @ApiPropertyOptional({ description: 'Max results', default: 50 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  limit?: number = 50;
}

export class QueryFingerprintDto {
  @ApiPropertyOptional({ description: 'Start time (ISO 8601)' })
  @IsOptional() @IsString()
  from?: string;

  @ApiPropertyOptional({ description: 'End time (ISO 8601)' })
  @IsOptional() @IsString()
  to?: string;

  @ApiPropertyOptional({ description: 'Max results', default: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500)
  limit?: number = 100;
}
