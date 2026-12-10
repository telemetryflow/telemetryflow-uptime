import { IsString, IsOptional, IsNumber, IsObject } from "class-validator";

export class UpdateCockroachdbInstanceDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  host?: string;

  @IsOptional()
  @IsNumber()
  sqlPort?: number;

  @IsOptional()
  @IsNumber()
  adminPort?: number;

  @IsOptional()
  @IsString()
  clusterId?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
