import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsArray,
  IsUUID,
} from "class-validator";

export class CreateMonitoringRuleRequestDto {
  @IsUUID() instanceId: string;
  @IsString() metricName: string;
  @IsEnum(["gt", "gte", "lt", "lte", "eq"]) operator: string;
  @IsNumber() threshold: number;
  @IsOptional() @IsNumber() durationSeconds: number;
  @IsEnum(["info", "warning", "critical"]) severity: string;
  @IsOptional() @IsBoolean() enabled: boolean;
  @IsOptional() @IsArray() notificationChannelIds: string[];
}
