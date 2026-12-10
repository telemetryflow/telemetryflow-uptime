import { IsOptional, IsString, IsArray, IsDateString, IsNumber, IsIn, Min, Max } from "class-validator";
import { Transform } from "class-transformer";
import { COST_GROUP_BY_COLUMNS } from "../../domain/value-objects/CostGroupBy";

export class CostAnalysisQueryRequest {
  @IsOptional() @IsDateString()
  from?: string;

  @IsOptional() @IsDateString()
  to?: string;

  @IsOptional() @IsArray()
  @Transform(({ value }) => (typeof value === "string" ? value.split(",") : value))
  @IsString({ each: true })
  providers?: string[];

  @IsOptional() @IsArray()
  @Transform(({ value }) => (typeof value === "string" ? value.split(",") : value))
  @IsIn(COST_GROUP_BY_COLUMNS, { each: true })
  groupBy?: string[];

  @IsOptional() @IsNumber() @Min(1) @Max(1000)
  @Transform(({ value }) => Number(value))
  limit?: number;
}
