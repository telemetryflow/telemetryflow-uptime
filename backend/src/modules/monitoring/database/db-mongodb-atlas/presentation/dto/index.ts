import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  Max,
  Matches,
  IsArray,
} from "class-validator";

export class RegisterConnectionDto {
  @IsString()
  name: string;

  @IsString()
  @Matches(/^[a-z0-9]{8,24}$/)
  publicKey: string;

  @IsString()
  privateKey: string;

  @IsString()
  @Matches(/^[a-f0-9]{24}$/)
  groupId: string;

  @IsOptional()
  @IsString()
  orgId?: string;

  @IsOptional()
  @IsString()
  workspaceId?: string;

  @IsOptional()
  @IsNumber()
  @Min(60)
  @Max(86400)
  collectionInterval?: number;
}

export class UpdateConnectionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  publicKey?: string;

  @IsOptional()
  @IsString()
  privateKey?: string;

  @IsOptional()
  @IsString()
  groupId?: string;

  @IsOptional()
  @IsNumber()
  @Min(60)
  @Max(86400)
  collectionInterval?: number;

  @IsOptional()
  @IsString()
  status?: string;
}

export class QueryMetricsDto {
  @IsOptional()
  @IsString()
  metricNames?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsString()
  granularity?: string;

  @IsOptional()
  @IsString()
  clusterName?: string;
}

export class QuerySlowQueriesDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsNumber()
  threshold?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(1000)
  limit?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsString()
  namespace?: string;
}

export class QueryAlertsDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class QuerySnapshotsDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class PaginationDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;
}
