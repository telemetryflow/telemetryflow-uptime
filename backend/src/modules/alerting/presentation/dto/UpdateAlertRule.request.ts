import {
  IsString,
  IsOptional,
  IsArray,
  IsEnum,
  IsObject,
  IsBoolean,
  MaxLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  AlertSeverity,
  AlertPriorityLevel,
  AlertTagCategory,
} from "../../domain/value-objects";
import {
  AlertConditionDto,
  NotificationChannelRefDto,
  AlertPolicyDto,
  AlertTagDto,
} from "./CreateAlertRule.request";

export class UpdateAlertRuleRequestDto {
  @ApiPropertyOptional({
    description: "Name of the alert rule",
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: "Description of the alert rule" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description: "Alert severity",
    enum: AlertSeverity,
  })
  @IsOptional()
  @IsEnum(AlertSeverity)
  severity?: AlertSeverity;

  @ApiPropertyOptional({
    description: "Alert conditions",
    type: [AlertConditionDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlertConditionDto)
  conditions?: AlertConditionDto[];

  @ApiPropertyOptional({
    description: "Notification channels to alert",
    type: [NotificationChannelRefDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NotificationChannelRefDto)
  notificationChannels?: NotificationChannelRefDto[];

  @ApiPropertyOptional({
    description: "Labels for categorization",
    type: "object",
    additionalProperties: { type: "string" },
  })
  @IsOptional()
  @IsObject()
  labels?: Record<string, string>;

  @ApiPropertyOptional({
    description: "Annotations with additional info",
    type: "object",
    additionalProperties: { type: "string" },
  })
  @IsOptional()
  @IsObject()
  annotations?: Record<string, string>;

  @ApiPropertyOptional({
    description: 'Evaluation interval (e.g., "1m", "5m")',
  })
  @IsOptional()
  @IsString()
  evaluationInterval?: string;

  @ApiPropertyOptional({
    description: 'Duration condition must be true before alerting (e.g., "5m")',
  })
  @IsOptional()
  @IsString()
  forDuration?: string;

  @ApiPropertyOptional({
    description: "Mute timing names",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  muteTimings?: string[];

  @ApiPropertyOptional({
    description: "Response priority P1-P5.",
    enum: AlertPriorityLevel,
  })
  @IsOptional()
  @IsEnum(AlertPriorityLevel)
  priority?: AlertPriorityLevel;

  @ApiPropertyOptional({
    description: "Short human caption shown in notifications.",
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  caption?: string;

  @ApiPropertyOptional({
    description: "Query language (condition, tfql, promql, elasticsearch, sql)",
  })
  @IsOptional()
  @IsString()
  queryLanguage?: string;

  @ApiPropertyOptional({
    description: "Raw query string for TFQL/PromQL",
  })
  @IsOptional()
  @IsString()
  queryString?: string;

  @ApiPropertyOptional({
    description:
      "Structured response policy reference. Pass null to clear the existing policy.",
    type: AlertPolicyDto,
    nullable: true,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AlertPolicyDto)
  policy?: AlertPolicyDto | null;

  @ApiPropertyOptional({
    description: "Resources impacted by this alert.",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  impactedResources?: string[];

  @ApiPropertyOptional({
    description: "Comprehensive, categorized metadata tags.",
    type: [AlertTagDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlertTagDto)
  tags?: AlertTagDto[];
}
