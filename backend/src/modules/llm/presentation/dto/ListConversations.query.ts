/**
 * List Conversations Query DTO
 */

import {
  IsOptional,
  IsInt,
  IsBoolean,
  IsEnum,
  IsString,
  Min,
  Max,
  MaxLength,
} from "class-validator";
import { Transform } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";
import type { ContextType } from "../../domain/aggregates/Conversation";
import { CONTEXT_TYPES } from "../../domain/aggregates/context-types";
import { TELEMETRYFLOW_HARD_LIMIT } from "../../../../shared/constants/telemetry-limits";

// Whitelist derived from the single source-of-truth registry (no drift).
const ContextTypes = CONTEXT_TYPES;

export class ListConversationsQueryDto {
  @ApiPropertyOptional({
    description: "Page number",
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => parseInt(value, 10))
  page?: number = 1;

  @ApiPropertyOptional({
    description: "Items per page",
    default: 20,
    minimum: 1,
    maximum: TELEMETRYFLOW_HARD_LIMIT,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(TELEMETRYFLOW_HARD_LIMIT)
  @Transform(({ value }) => parseInt(value, 10))
  pageSize?: number = 20;

  @ApiPropertyOptional({
    description: "Filter by context type",
    enum: ContextTypes,
  })
  @IsOptional()
  @IsEnum(ContextTypes)
  contextType?: ContextType;

  @ApiPropertyOptional({
    description: "Filter by archived status",
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === "true" || value === true)
  isArchived?: boolean;

  @ApiPropertyOptional({
    description: "Search by title",
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
