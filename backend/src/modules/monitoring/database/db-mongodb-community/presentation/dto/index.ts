import { IsOptional, IsString, IsBoolean, IsNumber, IsObject } from "class-validator";

export class SyncInstanceDto {
  @IsString()
  instanceAddress: string;

  @IsOptional()
  @IsString()
  replicaSet?: string;

  @IsOptional()
  @IsString()
  memberState?: string;

  @IsOptional()
  @IsString()
  mongodbVersion?: string;

  @IsOptional()
  @IsBoolean()
  isMongos?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class QueryInstancesDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  replicaSet?: string;

  @IsOptional()
  @IsString()
  memberState?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsNumber()
  page?: number;

  @IsOptional()
  @IsNumber()
  limit?: number;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsString()
  sortOrder?: "ASC" | "DESC";
}
