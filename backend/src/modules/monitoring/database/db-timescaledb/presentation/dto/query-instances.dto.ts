import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, IsNumber, IsEnum } from "class-validator";
import { Transform } from "class-transformer";

export class QueryTsdbInstancesDto {
  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => parseInt(value, 10))
  page?: number;

  @ApiPropertyOptional() @IsOptional() @Transform(({ value }) => parseInt(value, 10))
  limit?: number;

  @ApiPropertyOptional() @IsOptional() @IsString()
  status?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  sortBy?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  sortOrder?: "ASC" | "DESC";
}
