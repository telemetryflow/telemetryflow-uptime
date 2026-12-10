/**
 * Generate Insight Request DTO
 */

import {
  IsString,
  IsOptional,
  IsEnum,
  IsUUID,
  IsDateString,
  IsObject,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { ContextType } from "../../domain/aggregates/Conversation";
import { CONTEXT_TYPES } from "../../domain/aggregates/context-types";

// Whitelist derived from the single source-of-truth registry (no drift).
const ContextTypes = CONTEXT_TYPES;

const InsightTypes = [
  "chronology",
  "prediction",
  "recommendation",
  "root-cause",
  "pattern",
] as const;

export class GenerateInsightRequestDto {
  @ApiProperty({
    description: "Type of insight to generate",
    enum: InsightTypes,
    example: "root-cause",
  })
  @IsEnum(InsightTypes)
  insightType: "chronology" | "prediction" | "recommendation" | "root-cause" | "pattern";

  @ApiProperty({
    description: "Context type for the insight",
    enum: ContextTypes,
    example: "alerts",
  })
  @IsEnum(ContextTypes)
  contextType: ContextType;

  @ApiPropertyOptional({
    description: "Specific context ID (e.g., alert ID, incident ID)",
  })
  @IsOptional()
  @IsString()
  contextId?: string;

  @ApiPropertyOptional({
    description: "LLM Provider ID to use",
  })
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @ApiPropertyOptional({
    description: "Start of time range (ISO 8601)",
    example: "2024-01-01T00:00:00Z",
  })
  @IsOptional()
  @IsDateString()
  timeFrom?: string;

  @ApiPropertyOptional({
    description: "End of time range (ISO 8601)",
    example: "2024-01-02T00:00:00Z",
  })
  @IsOptional()
  @IsDateString()
  timeTo?: string;

  @ApiPropertyOptional({
    description: "Additional context data",
    type: "object",
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  additionalContext?: Record<string, unknown>;
}
