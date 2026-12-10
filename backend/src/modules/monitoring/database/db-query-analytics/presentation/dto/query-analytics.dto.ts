import { IsOptional, IsString, IsNumber, IsEnum, IsIn, Min, Max, IsDateString, IsArray } from "class-validator";
import { Type } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";

const QAN_ENGINES = [
  "mysql", "mariadb", "percona", "postgresql", "clickhouse",
  "mongodb", "mssql", "cockroachdb", "timescaledb",
  "rds_postgresql", "aurora",
];

export class ListQANQueriesDto {
  @ApiPropertyOptional({ enum: QAN_ENGINES })
  @IsOptional()
  @IsString()
  @IsIn(QAN_ENGINES)
  engine?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  engines?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  instanceId?: string;

  @ApiPropertyOptional({ description: "TFO-Agent ID for unified qan_metrics reads" })
  @IsOptional()
  @IsString()
  agentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  schema?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  schemas?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  queryKinds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  host?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  queryKind?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minDurationMs?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sort?: string;

  @ApiPropertyOptional({ enum: ["ASC", "DESC"] })
  @IsOptional()
  @IsIn(["ASC", "DESC"])
  order?: "ASC" | "DESC";

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(200)
  pageSize?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class GetQANQueryDetailDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  instanceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  agentId?: string;

  @ApiPropertyOptional({ enum: QAN_ENGINES })
  @IsOptional()
  @IsString()
  @IsIn(QAN_ENGINES)
  engine?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class GetQANFiltersDto {
  @ApiPropertyOptional({ enum: QAN_ENGINES })
  @IsOptional()
  @IsString()
  @IsIn(QAN_ENGINES)
  engine?: string;
  @ApiPropertyOptional({ description: "Filter by multiple engines (scope schema options)", isArray: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  engines?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  instanceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  agentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}
