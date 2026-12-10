import { IsOptional, IsString, IsEnum } from "class-validator";

export class AuroraMetricsQueryDto {
  @IsOptional() @IsString() metric_names?: string;
  @IsOptional() @IsString() instance_id?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsEnum(['1m', '1h', '1d']) interval?: string;
}
