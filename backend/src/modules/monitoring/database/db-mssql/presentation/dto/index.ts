import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, IsArray, IsDateString, Min, Max } from "class-validator";
import { Type } from "class-transformer";

export class RegisterMssqlInstanceDto {
  @IsString() name: string;
  @IsString() host: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(65535) port?: number;
  @IsOptional() @IsString() instanceName?: string;
  @IsOptional() @IsEnum(["sql_server", "windows_ntlm", "windows_kerberos"]) authType?: string;
  @IsOptional() @IsString() username?: string;
  @IsOptional() @IsString() password?: string;
  @IsOptional() @IsString() domain?: string;
  @IsOptional() @IsString() databaseName?: string;
  @IsOptional() @IsBoolean() encrypt?: boolean;
  @IsOptional() @IsBoolean() trustServerCertificate?: boolean;
  @IsOptional() tags?: Record<string, unknown>;
  @IsOptional() @Type(() => Number) @IsNumber() collectionIntervalSeconds?: number;
  @IsOptional() @IsBoolean() queryAnalyticsEnabled?: boolean;
  @IsOptional() @IsBoolean() indexMonitoringEnabled?: boolean;
  @IsOptional() @IsBoolean() agMonitoringEnabled?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) includeDatabases?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) excludeDatabases?: string[];
}

export class UpdateMssqlInstanceDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsString() host?: string;
  @IsOptional() @Type(() => Number) @IsNumber() port?: number;
  @IsOptional() @IsString() instanceName?: string;
  @IsOptional() @IsEnum(["sql_server", "windows_ntlm", "windows_kerberos"]) authType?: string;
  @IsOptional() @IsString() username?: string;
  @IsOptional() @IsString() password?: string;
  @IsOptional() @IsString() domain?: string;
  @IsOptional() @IsString() databaseName?: string;
  @IsOptional() @IsBoolean() encrypt?: boolean;
  @IsOptional() @IsBoolean() trustServerCertificate?: boolean;
  @IsOptional() tags?: Record<string, unknown>;
  @IsOptional() @Type(() => Number) @IsNumber() collectionIntervalSeconds?: number;
  @IsOptional() @IsBoolean() queryAnalyticsEnabled?: boolean;
  @IsOptional() @IsBoolean() indexMonitoringEnabled?: boolean;
  @IsOptional() @IsBoolean() agMonitoringEnabled?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) includeDatabases?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) excludeDatabases?: string[];
}

export class ListMssqlInstancesQueryDto {
  @IsOptional() @Type(() => Number) @IsNumber() page?: number;
  @IsOptional() @Type(() => Number) @IsNumber() pageSize?: number;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() edition?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() sortBy?: string;
  @IsOptional() @IsEnum(["ASC", "DESC"]) sortOrder?: "ASC" | "DESC";
}

export class GetMetricsQueryDto {
  @IsOptional() @IsString() metric_names?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsString() step?: string;
  @IsOptional() @IsString() timezone?: string;
}

export class ListQueryStatsQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsString() sort?: string;
  @IsOptional() @IsString() database?: string;
  @IsOptional() @Type(() => Number) @IsNumber() page?: number;
  @IsOptional() @Type(() => Number) @IsNumber() pageSize?: number;
}

export class GetWaitStatsQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsString() categories?: string;
}

export class CreateMonitoringRuleDto {
  @IsString() metricName: string;
  @IsEnum(["gt", "gte", "lt", "lte", "eq"]) operator: string;
  @Type(() => Number) @IsNumber() threshold: number;
  @IsOptional() @Type(() => Number) @IsNumber() durationSeconds?: number;
  @IsOptional() @IsEnum(["info", "warning", "critical"]) severity?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsArray() notificationChannelIds?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() cooldownSeconds?: number;
}

export class UpdateMonitoringRuleDto {
  @IsOptional() @IsString() metricName?: string;
  @IsOptional() @IsEnum(["gt", "gte", "lt", "lte", "eq"]) operator?: string;
  @IsOptional() @Type(() => Number) @IsNumber() threshold?: number;
  @IsOptional() @Type(() => Number) @IsNumber() durationSeconds?: number;
  @IsOptional() @IsEnum(["info", "warning", "critical"]) severity?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsArray() notificationChannelIds?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() cooldownSeconds?: number;
}
