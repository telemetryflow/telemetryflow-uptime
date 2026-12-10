import {
  IsString,
  IsOptional,
  IsArray,
  IsEnum,
  IsIn,
  IsObject,
  IsBoolean,
  IsUUID,
  MaxLength,
  ValidateNested,
  IsNumber,
} from "class-validator";
import { Type } from "class-transformer";
import {
  QUERY_TARGET_VALUES,
  ALERT_SOURCE_TYPE_VALUES,
} from "../../domain/value-objects/QueryDefinition";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  AlertSeverity,
  ConditionOperator,
  ConditionAggregation,
  AlertPriorityLevel,
  AlertTagCategory,
} from "../../domain/value-objects";

export class AlertConditionDto {
  @ApiProperty({ description: "Metric name to monitor", example: "cpu_usage" })
  @IsString()
  metric: string;

  @ApiPropertyOptional({
    description: "Aggregation function",
    enum: ConditionAggregation,
    default: ConditionAggregation.AVG,
  })
  @IsOptional()
  @IsEnum(ConditionAggregation)
  aggregation?: ConditionAggregation;

  @ApiPropertyOptional({
    description: "Comparison operator",
    enum: ConditionOperator,
    default: ConditionOperator.GREATER_THAN,
  })
  @IsOptional()
  @IsEnum(ConditionOperator)
  operator?: ConditionOperator;

  @ApiProperty({ description: "Threshold value", example: 80 })
  @IsNumber()
  threshold: number;

  @ApiProperty({ description: "Duration to evaluate over", example: "5m" })
  @IsString()
  duration: string;

  @ApiPropertyOptional({
    description: "Additional label filters",
    type: "object",
    additionalProperties: { type: "string" },
  })
  @IsOptional()
  @IsObject()
  labels?: Record<string, string>;
}

export class NotificationChannelRefDto {
  @ApiProperty({ description: "Notification channel ID" })
  @IsUUID()
  channelId: string;

  @ApiPropertyOptional({
    description: "Send notification when alert is resolved",
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  sendOnResolve?: boolean;
}

export class AlertPolicyDto {
  @ApiProperty({ description: "Policy name", maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ description: "Policy description", maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: "Runbook URL (http/https)",
    example: "https://runbooks.example.com/cpu",
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  runbookUrl?: string;
}

export class AlertTagDto {
  @ApiProperty({ description: "Tag key (lowercased)", example: "provider" })
  @IsString()
  @MaxLength(100)
  key: string;

  @ApiProperty({ description: "Tag value", example: "prometheus" })
  @IsString()
  @MaxLength(500)
  value: string;

  @ApiPropertyOptional({
    description: "Tag category",
    enum: AlertTagCategory,
    default: AlertTagCategory.CUSTOM,
  })
  @IsOptional()
  @IsEnum(AlertTagCategory)
  category?: AlertTagCategory;
}

export class CreateAlertRuleRequestDto {
  @ApiProperty({ description: "Name of the alert rule", maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ description: "Description of the alert rule" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description: "Alert severity",
    enum: AlertSeverity,
    default: AlertSeverity.WARNING,
  })
  @IsOptional()
  @IsEnum(AlertSeverity)
  severity?: AlertSeverity;

  @ApiPropertyOptional({ description: "Workspace ID for scoped alert" })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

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
    default: "1m",
  })
  @IsOptional()
  @IsString()
  evaluationInterval?: string;

  @ApiPropertyOptional({
    description: 'Duration condition must be true before alerting (e.g., "5m")',
    default: "5m",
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
    description: "Query language — only condition-based rules are supported",
    enum: ["condition"],
    default: "condition",
  })
  @IsOptional()
  @IsIn(["condition"])
  queryLanguage?: string;

  @ApiPropertyOptional({
    description: "Query target — the data set the rule is evaluated against",
    enum: QUERY_TARGET_VALUES,
    default: "uptime",
  })
  @IsOptional()
  @IsIn(QUERY_TARGET_VALUES as string[])
  queryTarget?: string;

  @ApiPropertyOptional({
    description: "Alert source type (uptime, status-page, custom)",
    enum: ALERT_SOURCE_TYPE_VALUES,
    default: "uptime",
  })
  @IsOptional()
  @IsIn(ALERT_SOURCE_TYPE_VALUES as string[])
  sourceType?: string;

  @ApiPropertyOptional({
    description:
      "Response priority P1-P5. Defaults to the severity-derived value (critical->P1, warning->P3, info->P5).",
    enum: AlertPriorityLevel,
  })
  @IsOptional()
  @IsEnum(AlertPriorityLevel)
  priority?: AlertPriorityLevel;

  @ApiPropertyOptional({
    description: "Short human caption shown in notifications alongside the title.",
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  caption?: string;

  @ApiPropertyOptional({
    description: "Structured response policy reference.",
    type: AlertPolicyDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AlertPolicyDto)
  policy?: AlertPolicyDto;

  @ApiPropertyOptional({
    description:
      "Resources impacted by this alert (hosts, services, etc.). Rendered as a list in notifications.",
    type: [String],
    example: ["web-01", "web-02"],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  impactedResources?: string[];

  @ApiPropertyOptional({
    description:
      "Comprehensive, categorized metadata tags (provider/environment/service/severity/priority/custom).",
    type: [AlertTagDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlertTagDto)
  tags?: AlertTagDto[];
}
