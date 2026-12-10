import { IsString, IsOptional, IsNumber, IsObject, IsEnum, IsDateString } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class QueryDatabasesDto {
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() page?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() limit?: number;
}

export class CreateDatabaseDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty() @IsString() filePath: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() fileSize?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() journalMode?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() pageCount?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() pageSize?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() utilizationPct?: number;
  @ApiPropertyOptional() @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}

export class UpdateDatabaseDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() filePath?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() fileSize?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() journalMode?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() pageCount?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() pageSize?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() utilizationPct?: number;
  @ApiPropertyOptional() @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}

export class TriggerIntegrityCheckDto {
  @ApiProperty() @IsString() checkType: string;
}

export class MetricsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() metric_names?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() from?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() to?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() step?: string;
}
