import { IsString, IsOptional, IsNumber, IsObject, IsUUID } from "class-validator";

export class CreateCockroachdbInstanceDto {
  @IsString()
  name: string;

  @IsString()
  host: string;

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
