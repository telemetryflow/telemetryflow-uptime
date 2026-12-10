import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ── Ingestion DTOs ──────────────────────────────────────────────────────────

export class FlowRecordDto {
  @ApiProperty({ description: 'Flow observation timestamp (ISO-8601)' })
  @IsISO8601()
  timestamp!: string;

  @ApiProperty({ description: 'Traffic source', enum: ['hubble', 'caretta', 'istio'] })
  @IsIn(['hubble', 'caretta', 'istio'])
  source!: string;

  @ApiProperty({ description: 'Source workload name' })
  @IsString()
  sourceWorkload!: string;

  @ApiProperty({ description: 'Source namespace' })
  @IsString()
  sourceNamespace!: string;

  @ApiProperty({ description: 'Destination workload name' })
  @IsString()
  destWorkload!: string;

  @ApiProperty({ description: 'Destination namespace' })
  @IsString()
  destNamespace!: string;

  @ApiPropertyOptional({ description: 'L4 protocol (tcp/udp)' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Destination port' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(65535)
  port?: number;

  @ApiPropertyOptional({ description: 'L7 protocol (HTTP/gRPC/DNS)' })
  @IsOptional()
  @IsString()
  l7Protocol?: string;

  @ApiPropertyOptional({ description: 'HTTP method' })
  @IsOptional()
  @IsString()
  httpMethod?: string;

  @ApiPropertyOptional({ description: 'HTTP path' })
  @IsOptional()
  @IsString()
  httpPath?: string;

  @ApiPropertyOptional({ description: 'HTTP status code' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(599)
  httpStatus?: number;

  @ApiPropertyOptional({ description: 'Bytes sent' })
  @IsOptional()
  @IsInt()
  @Min(0)
  bytesSent?: number;

  @ApiPropertyOptional({ description: 'Bytes received' })
  @IsOptional()
  @IsInt()
  @Min(0)
  bytesRecv?: number;

  @ApiPropertyOptional({ description: 'Packet count' })
  @IsOptional()
  @IsInt()
  @Min(0)
  packets?: number;

  @ApiPropertyOptional({ description: 'Verdict', enum: ['forwarded', 'dropped', 'error'] })
  @IsOptional()
  @IsString()
  verdict?: string;

  @ApiPropertyOptional({ description: 'Drop reason (when verdict=dropped)' })
  @IsOptional()
  @IsString()
  dropReason?: string;

  @ApiPropertyOptional({ description: 'Latency in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  latencyMs?: number;

  @ApiPropertyOptional({ description: 'DNS query domain (when l7Protocol=DNS)' })
  @IsOptional()
  @IsString()
  dnsQuery?: string;

  @ApiPropertyOptional({ description: 'DNS response code' })
  @IsOptional()
  @IsString()
  dnsRcode?: string;

  @ApiPropertyOptional({ description: 'DNS TTL seconds' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dnsTtl?: number;

  @ApiPropertyOptional({ description: 'Sample ratio (1 = full capture)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  sampleRatio?: number;
}

export class IngestFlowsDto {
  @ApiProperty({ description: 'Cluster id these flows belong to' })
  @IsString()
  clusterId!: string;

  @ApiProperty({ type: [FlowRecordDto], description: 'Batch of flow records' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FlowRecordDto)
  flows!: FlowRecordDto[];
}

export class DetectedSourceDto {
  @ApiProperty({ description: 'Source name (hubble/caretta/istio)' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Detection status', enum: ['available', 'not_found', 'error'] })
  @IsString()
  status!: string;

  @ApiPropertyOptional({ description: 'Detected version' })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiPropertyOptional({ description: 'Native to the cluster CNI (e.g. Cilium/Hubble)' })
  @IsOptional()
  native?: boolean;

  @ApiPropertyOptional({ description: 'Human-readable detection message' })
  @IsOptional()
  @IsString()
  message?: string;
}

export class RecommendedSourceDto {
  @ApiProperty({ description: 'Recommended source name' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Why this source is recommended' })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ description: 'Install command (non-Helm)' })
  @IsOptional()
  @IsString()
  installCommand?: string;

  @ApiPropertyOptional({ description: 'Docs URL' })
  @IsOptional()
  @IsString()
  docsUrl?: string;
}

export class ReportSourcesDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiProperty({ description: 'Active traffic source (empty when none active)' })
  @IsString()
  active!: string;

  @ApiProperty({ type: [DetectedSourceDto], description: 'Detected sources' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DetectedSourceDto)
  detected!: DetectedSourceDto[];

  @ApiProperty({ type: [String], description: 'Names of sources not detected' })
  @IsArray()
  @IsString({ each: true })
  notDetected!: string[];

  @ApiPropertyOptional({ type: RecommendedSourceDto, description: 'Recommended source to install' })
  @IsOptional()
  @ValidateNested()
  @Type(() => RecommendedSourceDto)
  recommended?: RecommendedSourceDto;

  @ApiPropertyOptional({ description: 'Cluster platform / CNI info' })
  @IsOptional()
  clusterInfo?: Record<string, unknown>;
}

// ── Read query DTOs ─────────────────────────────────────────────────────────

class TimeRangeQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiPropertyOptional({ description: 'From time (ISO-8601)' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'To time (ISO-8601)' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class SourcesQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;
}

export class FlowsQueryDto extends TimeRangeQueryDto {
  @ApiPropertyOptional({ description: 'Namespace filter (destination namespace)' })
  @IsOptional()
  @IsString()
  namespace?: string;

  @ApiPropertyOptional({ description: 'Max rows', default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;

  @ApiPropertyOptional({ description: 'Row offset', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class TopPathsQueryDto extends TimeRangeQueryDto {
  @ApiPropertyOptional({ description: 'Max rows', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class DnsQueryDto extends TimeRangeQueryDto {
  @ApiPropertyOptional({ description: 'Max rows', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class DropsQueryDto extends TimeRangeQueryDto {
  @ApiPropertyOptional({ description: 'Max rows', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;
}

export class OverviewQueryDto extends TimeRangeQueryDto {}
