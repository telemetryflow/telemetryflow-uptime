import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export type CacheType = 'redis' | 'memcache' | 'valkey';

// ---------------------------------------------------------------------------
// Request DTOs
// ---------------------------------------------------------------------------

export class ListCacheInventoryQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by cache type (comma-separated: redis,memcache,valkey)',
    example: 'redis',
  })
  @IsOptional()
  @IsString()
  readonly type?: string;

  @ApiPropertyOptional({
    description: 'Filter by health status (comma-separated: healthy,degraded,unreachable,unknown)',
    example: 'healthy',
  })
  @IsOptional()
  @IsString()
  readonly status?: string;

  @ApiPropertyOptional({ description: 'Search by instance name or host' })
  @IsOptional()
  @IsString()
  readonly search?: string;

  @ApiPropertyOptional({ description: 'Page number (1-based)', default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  readonly page?: number;

  @ApiPropertyOptional({ description: 'Items per page', default: 50, minimum: 1, maximum: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  readonly pageSize?: number;
}

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

export interface CacheInventoryInstanceDto {
  id: string;
  name: string;
  type: CacheType;
  host: string;
  port: number;
  status: string;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CacheInventoryListResponseDto {
  instances: CacheInventoryInstanceDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CacheInventoryStatsDto {
  total: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
}
