import { IsString, IsUUID, IsOptional, IsNumber, IsArray, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

export class AuroraMetricPointDto {
  @IsString() cluster_identifier: string;
  @IsString() @IsOptional() instance_identifier?: string;
  @IsString() metric_name: string;
  @IsString() @IsOptional() metric_category?: string;
  @IsNumber() value: number;
  @IsString() @IsOptional() unit?: string;
  @IsString() timestamp: string;
  @IsOptional() dimensions?: Record<string, string>;
}

export class IngestAuroraMetricsDto {
  @IsUUID() organization_id: string;
  @IsUUID() @IsOptional() workspace_id?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => AuroraMetricPointDto) metrics: AuroraMetricPointDto[];
}
