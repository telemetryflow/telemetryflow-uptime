import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsObject,
} from "class-validator";

export class CreateTsdbInstanceDto {
  @ApiProperty() @IsString()
  name: string;

  @ApiProperty() @IsString()
  host: string;

  @ApiPropertyOptional() @IsNumber() @IsOptional()
  port?: number;

  @ApiProperty() @IsString()
  databaseName: string;

  @ApiPropertyOptional() @IsString() @IsOptional()
  pgVersion?: string;

  @ApiPropertyOptional() @IsString() @IsOptional()
  tsdbVersion?: string;

  @ApiPropertyOptional() @IsBoolean() @IsOptional()
  isDistributed?: boolean;

  @ApiPropertyOptional() @IsObject() @IsOptional()
  tags?: Record<string, string>;
}
