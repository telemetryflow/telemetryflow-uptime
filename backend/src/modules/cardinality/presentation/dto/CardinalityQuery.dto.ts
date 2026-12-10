import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  IsDateString,
  IsIn,
} from "class-validator";
import { Type } from "class-transformer";

const TIERS = ["T1", "T2", "T3", "T4", "T5"] as const;

/** Window-only query params (overview / recommendations / detail). */
export class CardinalityWindowQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}

/** Query params for the recommendations endpoint (window + capability). */
export class CardinalityRecommendationsQueryDto extends CardinalityWindowQueryDto {
  @ApiPropertyOptional({ description: "Filter to one collector capability" })
  @IsOptional()
  @IsString()
  capability?: string;
}

const DECISION_STATUSES = [
  "proposed",
  "approved",
  "rejected",
  "applied",
  "rolled_back",
] as const;

/** Query params for `GET /api/v2/cardinality/recommendations/changes` (audit log). */
export class ListCardinalityChangesQueryDto {
  @ApiPropertyOptional({ description: "Filter by decision status", enum: DECISION_STATUSES })
  @IsOptional()
  @IsIn(DECISION_STATUSES)
  status?: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 100;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

/** Query params for `GET /api/v2/cardinality/profiles`. */
export class ListProfilesQueryDto extends CardinalityWindowQueryDto {
  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number = 50;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({ description: "Substring match on table or column name" })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: "Filter by collector capability" })
  @IsOptional()
  @IsString()
  capability?: string;

  @ApiPropertyOptional({ description: "Filter by signal type" })
  @IsOptional()
  @IsString()
  signal?: string;

  @ApiPropertyOptional({ description: "Filter by tier", enum: TIERS })
  @IsOptional()
  @IsIn(TIERS)
  tier?: string;

  @ApiPropertyOptional({ description: "Filter by signal table name" })
  @IsOptional()
  @IsString()
  table?: string;
}

/** Query params for `GET /api/v2/cardinality/usage`. */
export class ListUsageQueryDto extends CardinalityWindowQueryDto {
  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number = 50;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({ description: "Substring match on table or column name" })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: "Filter by collector capability" })
  @IsOptional()
  @IsString()
  capability?: string;

  @ApiPropertyOptional({ description: "Filter by signal type" })
  @IsOptional()
  @IsString()
  signal?: string;

  @ApiPropertyOptional({ description: "Filter by signal table name" })
  @IsOptional()
  @IsString()
  table?: string;
}
