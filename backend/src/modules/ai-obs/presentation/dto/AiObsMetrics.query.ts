import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsInt, Min, Max, IsDateString, IsString, MaxLength } from "class-validator";
import { Type } from "class-transformer";

/**
 * Query params for the LLM Metrics Dashboard timeseries endpoint.
 *
 * `organizationId` is NEVER accepted here — it is resolved from the JWT.
 */
export class AiObsMetricsTimeseriesQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({
    description: "Bucket width in seconds (clamped to 10..86400)",
    default: 3600,
    minimum: 10,
    maximum: 86_400,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(86_400)
  intervalSec?: number = 3600;

  @ApiPropertyOptional({
    description:
      "Registered AI-agent slug to scope the series to one agent (omit = whole org).",
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  agent?: string;
}

/** Time-window-only query for the non-bucketed metrics endpoints. */
export class AiObsMetricsWindowQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}

/** Time-window + limit query for the top-models breakdown endpoint. */
export class AiObsMetricsModelsQueryDto extends AiObsMetricsWindowQueryDto {
  @ApiPropertyOptional({
    description: "Max models per ranking",
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;
}
