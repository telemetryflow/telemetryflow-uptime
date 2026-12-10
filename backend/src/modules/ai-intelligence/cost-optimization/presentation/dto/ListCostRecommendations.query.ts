import { IsOptional, IsString, IsNumber, Min } from "class-validator";
import { Transform } from "class-transformer";

export class ListCostRecommendationsQuery {
  @IsOptional() @IsNumber() @Min(1) @Transform(({ value }) => Number(value))
  page?: number;

  @IsOptional() @IsNumber() @Min(1) @Transform(({ value }) => Number(value))
  pageSize?: number;

  @IsOptional() @IsString()
  category?: string;

  @IsOptional() @IsString()
  provider?: string;

  @IsOptional() @IsString()
  status?: string;
}
