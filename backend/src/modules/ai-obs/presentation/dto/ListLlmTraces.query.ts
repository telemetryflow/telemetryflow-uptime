import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  IsDateString,
} from "class-validator";
import { Type } from "class-transformer";

/**
 * Query params for `GET /api/v2/ai-obs/traces`.
 *
 * `organizationId` is NEVER accepted here — it is resolved from the JWT.
 */
export class ListLlmTracesQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;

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

  @ApiPropertyOptional({ description: "Substring match on trace name or id" })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: "Filter by trace status_code (e.g. ok | error)" })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: "Filter to traces containing a span with this model_id" })
  @IsOptional()
  @IsString()
  model?: string;
}

/** Query params for the overview endpoint (time window only). */
export class AiObsOverviewQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}
