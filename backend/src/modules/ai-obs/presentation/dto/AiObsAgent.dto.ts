import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsObject,
  IsDateString,
} from "class-validator";
import { Type } from "class-transformer";

/**
 * DTOs for the AI Observability Agent Registry + Findings surface (Wave 7).
 *
 * `organizationId` is NEVER accepted in any of these — it is resolved from the
 * JWT context server-side.
 */
export class ListAgentsQueryDto {
  @ApiPropertyOptional({ description: "Filter by lifecycle status" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: "Filter by agent kind" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  agentKind?: string;

  @ApiPropertyOptional({ description: "Filter by source" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  source?: string;

  @ApiPropertyOptional({ description: "Free-text search (name/slug/owner)" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 50;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class CreateAgentDto {
  @ApiPropertyOptional({ description: "Display name" })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: "URL-safe slug (auto-derived from name if omitted)" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: "agent / chain / session / assistant" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  agentKind?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  owner?: string;

  @ApiPropertyOptional({ description: "first_party / third_party / external" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  source?: string;

  @ApiPropertyOptional({ description: "active / inactive / paused" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateAgentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  agentKind?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  owner?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

/** Time-window-only query for the findings endpoint. */
export class FindingsQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}
