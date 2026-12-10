/**
 * AI Observability — Evals & Datasets request DTOs (Wave 5).
 *
 * `organizationId` / `createdBy` are NEVER accepted from the client — they are
 * resolved from the JWT. All fields are class-validator constrained; the
 * global ValidationPipe (whitelist) strips unknown properties (mass-assignment
 * protection).
 */
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsString,
  IsObject,
  IsInt,
  IsNumber,
  IsBoolean,
  IsIn,
  Min,
  Max,
  MaxLength,
  IsUUID,
} from "class-validator";
import { Type } from "class-transformer";

// ── Datasets ─────────────────────────────────────────────────────────────────
export class CreateDatasetDto {
  @ApiProperty()
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: "URL-safe slug; derived from name if omitted" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ default: "manual" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  source?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class AddDatasetExampleDto {
  @ApiProperty({ type: Object })
  @IsObject()
  input!: Record<string, unknown>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  expectedOutput?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sourceTraceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  sourceSpanId?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

// ── Evaluations ──────────────────────────────────────────────────────────────
export class CreateEvaluationDto {
  @ApiProperty()
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(255)
  evaluatorName!: string;

  @ApiPropertyOptional({ default: "llm_judge" })
  @IsOptional()
  @IsString()
  @IsIn(["llm_judge", "code", "human"])
  evaluatorType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  datasetId?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: "Operator-authored judge instruction (system prompt)" })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  judgePrompt?: string;
}

export class RunEvaluationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  runLabel?: string;

  @ApiPropertyOptional({ description: "LLM provider id override; default provider otherwise" })
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @ApiPropertyOptional({ default: 0.7, minimum: 0, maximum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  passThreshold?: number;

  @ApiPropertyOptional({ default: 200, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

// ── Annotations ──────────────────────────────────────────────────────────────
export class CreateAnnotationDto {
  @ApiPropertyOptional({ default: "trace" })
  @IsOptional()
  @IsString()
  @IsIn(["trace", "span", "example"])
  targetType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  traceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  spanId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  exampleId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  evaluationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  label?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  passed?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  note?: string;
}

export class UpdateAnnotationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  passed?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  note?: string;

  @ApiPropertyOptional({ enum: ["open", "resolved", "dismissed"] })
  @IsOptional()
  @IsString()
  @IsIn(["open", "resolved", "dismissed"])
  status?: string;
}

// ── Shared list query ───────────────────────────────────────────────────────
export class ListPageQueryDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

export class ListAnnotationsQueryDto {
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

  @ApiPropertyOptional({ enum: ["open", "resolved", "dismissed"] })
  @IsOptional()
  @IsString()
  @IsIn(["open", "resolved", "dismissed"])
  status?: string;
}

export class ScoreDistributionQueryDto {
  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsString()
  to?: string;
}
