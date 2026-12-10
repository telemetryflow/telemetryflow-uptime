import { IsString, IsOptional, IsEnum, IsBoolean, IsNumber, IsArray, IsDateString } from "class-validator";

export class CreateCredentialDto {
  @IsString() name: string;
  @IsEnum(["access_key", "role_assumption"]) credentialType: string;
  @IsOptional() @IsString() accessKeyId?: string;
  @IsOptional() @IsString() secretAccessKey?: string;
  @IsOptional() @IsString() roleArn?: string;
  @IsOptional() @IsString() externalId?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() workspaceId?: string;
}

export class UpdateCredentialDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() secretAccessKey?: string;
  @IsOptional() @IsString() roleArn?: string;
  @IsOptional() @IsString() externalId?: string;
  @IsOptional() @IsString() region?: string;
}

export class RegisterRdsMysqlInstanceDto {
  @IsString() credentialId: string;
  @IsString() dbInstanceIdentifier: string;
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsString() workspaceId?: string;
}

export class UpdateRdsMysqlInstanceDto {
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsBoolean() collectionEnabled?: boolean;
  @IsOptional() @IsString() agentConnectionId?: string;
}

export class QueryMetricsDto {
  @IsArray() @IsString({ each: true }) metricNames: string[];
  @IsDateString() start: string;
  @IsDateString() end: string;
  @IsOptional() @IsString() step?: string;
  @IsOptional() @IsString() source?: string;
}

export class QueryQueriesDto {
  @IsOptional() @IsDateString() start?: string;
  @IsOptional() @IsDateString() end?: string;
  @IsOptional() @IsNumber() page?: number;
  @IsOptional() @IsNumber() limit?: number;
  @IsOptional() @IsString() sortBy?: string;
  @IsOptional() @IsString() sortOrder?: string;
}

export class QueryEventsDto {
  @IsOptional() @IsDateString() start?: string;
  @IsOptional() @IsDateString() end?: string;
  @IsOptional() @IsString() eventCategory?: string;
  @IsOptional() @IsNumber() page?: number;
  @IsOptional() @IsNumber() limit?: number;
}

export class QueryPerformanceInsightsDto {
  @IsDateString() start: string;
  @IsDateString() end: string;
  @IsOptional() @IsString() dimensionGroup?: string;
}

export class IngestAgentMetricsDto {
  @IsOptional() @IsString() dbInstanceIdentifier?: string;
  @IsOptional() globalStatus?: Record<string, number>;
  @IsOptional() queryDigests?: any[];
}
