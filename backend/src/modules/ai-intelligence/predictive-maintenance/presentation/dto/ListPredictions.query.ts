import { IsOptional, IsString, IsNumber, IsDateString, Min } from "class-validator";
import { Type } from "class-transformer";

export class ListPredictionsQueryDto {
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) pageSize?: number;
  @IsOptional() @IsString() resourceType?: string;
  @IsOptional() @IsString() horizon?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}
