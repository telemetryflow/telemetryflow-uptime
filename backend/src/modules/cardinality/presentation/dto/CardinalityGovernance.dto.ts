import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsInt,
  Min,
  Max,
  IsIn,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

const CAPABILITY_RE = /^[A-Za-z0-9_.:-]{1,100}$/;
const ROLLOUT_STATUSES = [
  "pending",
  "canary",
  "active",
  "superseded",
  "rolled_back",
] as const;
const NORMALIZATION_TYPES = ["digest", "url", "drop", "regex_replace"] as const;

/** One per-attribute value cap. */
export class DimensionCapDto {
  @ApiProperty({ description: "Attribute the cap applies to" })
  @IsString()
  @IsNotEmpty()
  attribute!: string;

  @ApiProperty({ description: "Max distinct values kept before overflow → sampled" })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  maxUnique!: number;
}

/** One dimension normalization rule pushed to the collector. */
export class NormalizationRuleDto {
  @ApiProperty({ description: "Attribute the rule applies to" })
  @IsString()
  @IsNotEmpty()
  attribute!: string;

  @ApiProperty({ enum: NORMALIZATION_TYPES })
  @IsIn(NORMALIZATION_TYPES)
  type!: string;

  @ApiPropertyOptional({ description: "regex_replace: validated match pattern" })
  @IsOptional()
  @IsString()
  pattern?: string;

  @ApiPropertyOptional({ description: "regex_replace: replacement" })
  @IsOptional()
  @IsString()
  replacement?: string;
}

/** Body for creating an agent dimension policy (a new version). */
export class CreateAgentDimensionPolicyDto {
  @ApiProperty({ description: "Collector capability (e.g. kubernetes, qan, kafka)" })
  @IsString()
  @IsNotEmpty()
  collectorCapability!: string;

  @ApiPropertyOptional({ type: [String], description: "Attribute allowlist" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowlist?: string[];

  @ApiPropertyOptional({ type: [DimensionCapDto], description: "Per-attribute caps" })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DimensionCapDto)
  caps?: DimensionCapDto[];

  @ApiPropertyOptional({ type: [NormalizationRuleDto], description: "Normalization rules" })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NormalizationRuleDto)
  normalizationRules?: NormalizationRuleDto[];

  @ApiPropertyOptional({ enum: ROLLOUT_STATUSES, description: "Initial rollout status" })
  @IsOptional()
  @IsIn(ROLLOUT_STATUSES)
  rolloutStatus?: string;

  static isValidCapability(capability: string): boolean {
    return CAPABILITY_RE.test(capability);
  }
}

/** Body for updating a policy's rollout status. */
export class SetPolicyRolloutStatusDto {
  @ApiProperty({ enum: ROLLOUT_STATUSES })
  @IsIn(ROLLOUT_STATUSES)
  rolloutStatus!: string;
}

/** Query params for listing dimension policies. */
export class ListPoliciesQueryDto {
  @ApiPropertyOptional({ description: "Filter by collector capability" })
  @IsOptional()
  @IsString()
  capability?: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number = 100;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

/** Query params for the agent distribution endpoint. */
export class DistributionQueryDto {
  @ApiPropertyOptional({ description: "Filter to one collector capability" })
  @IsOptional()
  @IsString()
  capability?: string;
}

/** Body for upserting a cardinality budget. */
export class UpsertCardinalityBudgetDto {
  @ApiProperty({ description: "Signal type (metrics | logs | traces | <capability>)" })
  @IsString()
  @IsNotEmpty()
  signalType!: string;

  @ApiPropertyOptional({ description: "Soft limit (warn + profile)", nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  softLimit?: number;

  @ApiPropertyOptional({ description: "Hard limit (shed to T5 sampled)", nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  hardLimit?: number;

  @ApiPropertyOptional({ default: 80, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  notifyThresholdPct?: number = 80;
}
