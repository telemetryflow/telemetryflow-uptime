/**
 * Send Message Request DTO
 */

import {
  IsString,
  IsOptional,
  IsEnum,
  IsUUID,
  IsObject,
  IsArray,
  IsDateString,
  ValidateNested,
  MaxLength,
  IsMimeType,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { ContextType } from "../../domain/aggregates/Conversation";
import { CONTEXT_TYPES } from "../../domain/aggregates/context-types";

export class AttachmentDto {
  @ApiProperty({ description: "MIME type of the attachment, e.g. image/jpeg" })
  @IsString()
  @IsMimeType()
  mediaType: string;

  @ApiProperty({ description: "Base64-encoded file data (no data-URL prefix)" })
  @IsString()
  data: string;

  @ApiProperty({ description: "Original file name" })
  @IsString()
  name: string;
}

// Whitelist for @IsEnum / Swagger — derived from the single source-of-truth
// registry so it can never drift from the ContextType union.
const ContextTypes = CONTEXT_TYPES;

export class SendMessageRequestDto {
  @ApiProperty({
    description: "The message content",
    maxLength: 32000,
    example: "Analyze recent error logs and identify patterns",
  })
  @IsString()
  @MaxLength(32000)
  message: string;

  @ApiPropertyOptional({
    description: "Conversation ID for continuing existing conversation",
  })
  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @ApiPropertyOptional({
    description: "LLM Provider ID to use (defaults to organization default)",
  })
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @ApiProperty({
    description: "Context type for the chat",
    enum: ContextTypes,
    example: "logs",
  })
  @IsEnum(ContextTypes)
  contextType: ContextType;

  @ApiPropertyOptional({
    description:
      "Multiple context types to fan out a single question across several " +
      "materialized views. When provided, the assistant collects each context " +
      "in parallel. Falls back to the single `contextType` when omitted.",
    enum: ContextTypes,
    isArray: true,
    example: ["logs", "metrics", "traces"],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(ContextTypes, { each: true })
  contextTypes?: ContextType[];

  @ApiPropertyOptional({
    description: "Specific context ID (e.g., alert ID, trace ID)",
  })
  @IsOptional()
  @IsString()
  contextId?: string;

  @ApiPropertyOptional({
    description: "Start of time range for context queries (ISO 8601). Defaults to 1 hour ago.",
    example: "2024-01-01T00:00:00Z",
  })
  @IsOptional()
  @IsDateString()
  timeFrom?: string;

  @ApiPropertyOptional({
    description: "End of time range for context queries (ISO 8601). Defaults to now.",
    example: "2024-01-02T00:00:00Z",
  })
  @IsOptional()
  @IsDateString()
  timeTo?: string;

  @ApiPropertyOptional({
    description: "Additional metadata for the message",
    type: "object",
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: "File attachments (images sent as content blocks to the model)",
    type: [AttachmentDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments?: AttachmentDto[];
}
