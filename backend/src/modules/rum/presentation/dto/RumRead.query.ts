import { Type } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Read-side query DTOs for the authenticated RUM analytics API (Wave 4).
 *
 * All datetime bounds are ISO-8601 strings; the ClickHouse read repository wraps
 * them in `parseDateTime64BestEffort`. `organizationId` is NEVER accepted here —
 * it is always taken from the JWT in the controller.
 */

/** Common time-window + app scope shared by every read endpoint. */
export class RumWindowQueryDto {
  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  appId?: string;
}

/** Timeseries window + bucket width for the trend charts. */
export class RumTimeseriesQueryDto extends RumWindowQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(30)
  @Max(86400)
  intervalSec?: number;
}

/** Pagination mixin used by the list endpoints. */
export class RumPaginatedQueryDto extends RumWindowQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}

export class RumSessionsQueryDto extends RumPaginatedQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  deviceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  browser?: string;

  @IsOptional()
  @Type(() => Boolean)
  hasError?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minDurationMs?: number;
}

export class RumViewsQueryDto extends RumPaginatedQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sessionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  urlPath?: string;
}

export class RumErrorsQueryDto extends RumPaginatedQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  release?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  type?: string;
}

export class RumResourcesQueryDto extends RumPaginatedQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sessionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  viewId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  statusCode?: number;
}

export class RumErrorGroupQueryDto extends RumWindowQueryDto {}
