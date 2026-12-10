import {
  IsString, IsInt, IsOptional, IsEnum, IsObject, IsArray, IsDateString, IsUUID, IsBoolean, IsNumber, Min, Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DatabaseTypeEnum } from '../../domain/value-objects/DatabaseType';
import { ProviderEnum } from '../../domain/value-objects/Provider';
import { EnvironmentTypeEnum } from '../../domain/value-objects/EnvironmentType';
import { InstanceStatusEnum } from '../../domain/value-objects/InstanceStatus';
import { RuleOperatorEnum } from '../../domain/value-objects/RuleOperator';
import { RuleSeverityEnum } from '../../domain/value-objects/RuleSeverity';

export class RegisterInstanceDto {
  @IsEnum(DatabaseTypeEnum)
  type: string;

  @IsString()
  name: string;

  @IsString()
  host: string;

  @IsInt()
  port: number;

  @IsOptional() @IsString()
  database_name?: string;

  @IsOptional() @IsEnum(ProviderEnum)
  provider?: string;

  @IsOptional() @IsEnum(EnvironmentTypeEnum)
  environment?: string;

  @IsOptional() @IsString()
  region?: string;

  @IsOptional() @IsString()
  display_name?: string;

  @IsObject()
  connection_config: Record<string, unknown>;

  @IsOptional() @IsObject()
  collection_config?: Record<string, unknown>;

  @IsOptional() @IsArray()
  tags?: Array<{ key: string; value: string }>;
}

export class UpdateInstanceDto {
  @IsOptional() @IsEnum(DatabaseTypeEnum) type?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() host?: string;
  @IsOptional() @IsInt() port?: number;
  @IsOptional() @IsString() database_name?: string;
  @IsOptional() @IsEnum(ProviderEnum) provider?: string;
  @IsOptional() @IsEnum(EnvironmentTypeEnum) environment?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() display_name?: string;
  @IsOptional() @IsObject() connection_config?: Record<string, unknown>;
  @IsOptional() @IsObject() collection_config?: Record<string, unknown>;
}

export class ListInstancesQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  page_size?: number = 20;

  @IsOptional() @IsString()
  sort_by?: string;

  @IsOptional() @IsString()
  sort_dir?: 'ASC' | 'DESC';

  @IsOptional() @IsString()
  type?: string;

  @IsOptional() @IsString()
  provider?: string;

  @IsOptional() @IsString()
  status?: string;

  @IsOptional() @IsEnum(EnvironmentTypeEnum)
  environment?: string;

  @IsOptional() @IsString()
  search?: string;
}

export class TestConnectionAdHocDto {
  @IsEnum(DatabaseTypeEnum)
  type: string;

  @IsObject()
  connection_config: Record<string, unknown>;
}

export class AgentRegisterDto {
  @IsEnum(DatabaseTypeEnum)
  type: string;

  @IsString()
  host: string;

  @IsInt()
  port: number;

  @IsOptional() @IsString()
  database_name?: string;

  @IsOptional() @IsString()
  version?: string;

  @IsOptional() @IsEnum(ProviderEnum)
  provider?: string;

  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;

  @IsString()
  agent_id: string;

  @IsOptional() @IsArray()
  tags?: Array<{ key: string; value: string }>;
}

export class AgentSyncDto {
  @IsOptional() @IsString()
  version?: string;

  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional() @IsEnum(InstanceStatusEnum)
  status?: string;

  @IsOptional() @IsString()
  error_message?: string;
}

export class UpdateStatusDto {
  @IsEnum(InstanceStatusEnum)
  status: string;

  @IsOptional() @IsDateString()
  maintenance_until?: string;
}

export class BulkOperationDto {
  @IsString()
  operation: string;

  @IsArray() @IsUUID('all', { each: true })
  instance_ids: string[];

  @IsObject()
  payload: Record<string, unknown>;
}

export class ManageTagsDto {
  @IsArray()
  tags: Array<{ key: string; value: string }>;
}

export class CreateMonitoringRuleDto {
  @IsString()
  metric_name: string;

  @IsEnum(RuleOperatorEnum)
  operator: string;

  @IsNumber()
  threshold: number;

  @IsOptional() @IsInt()
  duration_seconds?: number;

  @IsOptional() @IsEnum(RuleSeverityEnum)
  severity?: string;

  @IsOptional() @IsArray() @IsUUID('all', { each: true })
  notification_channel_ids?: string[];

  @IsOptional() @IsInt()
  cooldown_seconds?: number;

  @IsOptional() @IsString()
  description?: string;
}

export class UpdateMonitoringRuleDto {
  @IsOptional() @IsString() metric_name?: string;
  @IsOptional() @IsEnum(RuleOperatorEnum) operator?: string;
  @IsOptional() @IsNumber() threshold?: number;
  @IsOptional() @IsInt() duration_seconds?: number;
  @IsOptional() @IsEnum(RuleSeverityEnum) severity?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) notification_channel_ids?: string[];
  @IsOptional() @IsInt() cooldown_seconds?: number;
  @IsOptional() @IsString() description?: string;
}
