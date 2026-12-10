import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";
import { Type } from "class-transformer";

/** Query params for GET /errors/releases (spec §14.2). */
export class ListReleasesRequestDto {
  @ApiPropertyOptional({ isArray: true, type: String, description: "Project ids" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Type(() => String)
  projectIds?: string[];

  @ApiPropertyOptional({ description: "ISO 8601 window start" })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ description: "ISO 8601 window end" })
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
