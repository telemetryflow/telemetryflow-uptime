import { IsOptional, IsString, IsNumber, IsIn } from "class-validator";
import { Transform } from "class-transformer";

export class QueryCockroachdbInstancesDto {
  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  page?: number = 1;

  @IsOptional()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber()
  limit?: number = 20;

  @IsOptional()
  @IsString()
  @IsIn(["healthy", "degraded", "unreachable", "unknown"])
  status?: string;

  @IsOptional()
  @IsString()
  sortBy?: string = "createdAt";

  @IsOptional()
  @IsString()
  @IsIn(["ASC", "DESC"])
  sortOrder?: string = "DESC";
}
