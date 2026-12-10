import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsObject,
} from "class-validator";

export class UpdateTsdbInstanceDto {
  @ApiPropertyOptional() @IsString() @IsOptional()
  name?: string;

  @ApiPropertyOptional() @IsString() @IsOptional()
  host?: string;

  @ApiPropertyOptional() @IsNumber() @IsOptional()
  port?: number;

  @ApiPropertyOptional() @IsString() @IsOptional()
  databaseName?: string;

  @ApiPropertyOptional() @IsString() @IsOptional()
  pgVersion?: string;

  @ApiPropertyOptional() @IsString() @IsOptional()
  tsdbVersion?: string;

  @ApiPropertyOptional() @IsBoolean() @IsOptional()
  isDistributed?: boolean;

  @ApiPropertyOptional() @IsObject() @IsOptional()
  tags?: Record<string, string>;
}
