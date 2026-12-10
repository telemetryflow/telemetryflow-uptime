import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";
import { Type } from "class-transformer";
import { IssueState } from "../../infrastructure/persistence/entities";

/** Query params for GET /errors/issues (spec §11.1). */
export class ListIssuesRequestDto {
  @ApiPropertyOptional({ isArray: true, type: String, description: "Project ids" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @Type(() => String)
  projectIds?: string[];

  @ApiPropertyOptional({ enum: IssueState })
  @IsOptional()
  @IsEnum(IssueState)
  state?: IssueState;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assigneeId?: string;

  @ApiPropertyOptional({ description: "Free-text search over title/culprit/short_id" })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ description: "ISO 8601 window start" })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ description: "ISO 8601 window end" })
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
