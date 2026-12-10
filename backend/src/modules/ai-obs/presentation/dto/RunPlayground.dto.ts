import {
  IsArray,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

/**
 * A single model selected for a side-by-side Playground run. The model is
 * identified by its BYOLLM provider id (`providerId`); the provider row already
 * carries the model id, provider type, base URL, and encrypted key.
 */
export class PlaygroundModelDto {
  @ApiProperty({ description: "BYOLLM provider id to run this prompt against" })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  providerId!: string;
}

/** Optional per-run sampling overrides (fall back to the provider's config). */
export class PlaygroundParamsDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 32768 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(32768)
  maxTokens?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  topP?: number;
}

/**
 * Time window for the context data collected for a Playground run. ISO-8601
 * strings (`new Date().toISOString()`), sourced from the topbar global range.
 */
export class PlaygroundTimeRangeDto {
  @ApiProperty({ description: "Range start (ISO-8601)" })
  @IsISO8601()
  from!: string;

  @ApiProperty({ description: "Range end (ISO-8601)" })
  @IsISO8601()
  to!: string;
}

/**
 * Body for `POST /api/v2/ai-obs/playground/run` — run one prompt across a set of
 * selected BYOLLM models and compare the results side-by-side.
 */
export class RunPlaygroundDto {
  @ApiProperty({ description: "The prompt to send to every selected model" })
  @IsString()
  @MinLength(1)
  @MaxLength(32000)
  prompt!: string;

  @ApiProperty({
    type: [PlaygroundModelDto],
    description: "1-8 BYOLLM providers to compare",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PlaygroundModelDto)
  models!: PlaygroundModelDto[];

  @ApiPropertyOptional({ type: PlaygroundParamsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaygroundParamsDto)
  params?: PlaygroundParamsDto;

  @ApiPropertyOptional({ description: "Optional system prompt" })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  systemPrompt?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Selected observability contexts (ContextType values, e.g. 'uptime', 'incidents'). " +
      "Real org-scoped, time-ranged data for each is collected and injected into the prompt " +
      "so the models answer from actual telemetry instead of guessing.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  contexts?: string[];

  @ApiPropertyOptional({
    type: PlaygroundTimeRangeDto,
    description: "Time window for the collected context data (defaults to last 24h).",
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlaygroundTimeRangeDto)
  timeRange?: PlaygroundTimeRangeDto;
}
