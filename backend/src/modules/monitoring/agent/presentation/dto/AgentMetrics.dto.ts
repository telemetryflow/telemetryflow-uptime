import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsNumber,
  IsOptional,
  IsString,
  IsArray,
  ValidateNested,
  IsObject,
  Min,
} from "class-validator";
import { Type } from "class-transformer";

/**
 * CPU Metrics DTO - Maps to TFO-Agent SystemInfo CPU fields
 */
export class CpuMetricsDto {
  @ApiProperty({ description: "CPU usage percentage (0-100)", example: 45.5 })
  @IsNumber()
  @Min(0)
  usage: number;

  @ApiPropertyOptional({ description: "Number of CPU cores", example: 8 })
  @IsOptional()
  @IsNumber()
  cores?: number;

  @ApiPropertyOptional({ description: "Number of CPU threads", example: 16 })
  @IsOptional()
  @IsNumber()
  threads?: number;

  @ApiPropertyOptional({
    description: "CPU model name",
    example: "Intel(R) Core(TM) i7-10700",
  })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: "CPU frequency in MHz", example: 2900 })
  @IsOptional()
  @IsNumber()
  frequency?: number;

  @ApiPropertyOptional({
    description: "Per-core CPU usage array",
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  perCore?: number[];
}

/**
 * Memory Metrics DTO - Maps to TFO-Agent SystemInfo Memory fields
 */
export class MemoryMetricsDto {
  @ApiProperty({ description: "Total memory in bytes", example: 17179869184 })
  @IsNumber()
  @Min(0)
  total: number;

  @ApiProperty({ description: "Used memory in bytes", example: 8589934592 })
  @IsNumber()
  @Min(0)
  used: number;

  @ApiPropertyOptional({
    description: "Free memory in bytes",
    example: 8589934592,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  free?: number;

  @ApiPropertyOptional({
    description: "Available memory in bytes",
    example: 10737418240,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  available?: number;

  @ApiProperty({
    description: "Memory usage percentage (0-100)",
    example: 50.0,
  })
  @IsNumber()
  @Min(0)
  usedPercent: number;

  @ApiPropertyOptional({ description: "Buffer memory in bytes" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  buffers?: number;

  @ApiPropertyOptional({ description: "Cached memory in bytes" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cached?: number;

  @ApiPropertyOptional({ description: "Total swap in bytes" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  swapTotal?: number;

  @ApiPropertyOptional({ description: "Used swap in bytes" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  swapUsed?: number;

  @ApiPropertyOptional({ description: "Free swap in bytes" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  swapFree?: number;

  @ApiPropertyOptional({ description: "Swap usage percentage (0-100)" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  swapUsedPercent?: number;
}

/**
 * Disk Metrics DTO - Maps to TFO-Agent SystemInfo Disk fields
 */
export class DiskMetricsDto {
  @ApiProperty({ description: "Mount path", example: "/" })
  @IsString()
  path: string;

  @ApiProperty({
    description: "Total disk space in bytes",
    example: 107374182400,
  })
  @IsNumber()
  @Min(0)
  total: number;

  @ApiProperty({
    description: "Used disk space in bytes",
    example: 53687091200,
  })
  @IsNumber()
  @Min(0)
  used: number;

  @ApiPropertyOptional({
    description: "Free disk space in bytes",
    example: 53687091200,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  free?: number;

  @ApiProperty({ description: "Disk usage percentage (0-100)", example: 50.0 })
  @IsNumber()
  @Min(0)
  usedPercent: number;

  @ApiPropertyOptional({ description: "Disk IOPS (I/O operations per second)" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  iops?: number;

  @ApiPropertyOptional({ description: "Read latency in milliseconds" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  latencyRead?: number;

  @ApiPropertyOptional({ description: "Write latency in milliseconds" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  latencyWrite?: number;

  @ApiPropertyOptional({ description: "Bytes read" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  readBytes?: number;

  @ApiPropertyOptional({ description: "Bytes written" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  writeBytes?: number;
}

/**
 * Network Interface Metrics DTO - Maps to TFO-Agent SystemInfo Network fields
 */
export class NetworkMetricsDto {
  @ApiProperty({ description: "Network interface name", example: "eth0" })
  @IsString()
  interface: string;

  @ApiProperty({ description: "Bytes received", example: 1073741824 })
  @IsNumber()
  @Min(0)
  bytesRecv: number;

  @ApiProperty({ description: "Bytes sent", example: 536870912 })
  @IsNumber()
  @Min(0)
  bytesSent: number;

  @ApiPropertyOptional({ description: "Packets received" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  packetsRecv?: number;

  @ApiPropertyOptional({ description: "Packets sent" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  packetsSent?: number;

  @ApiPropertyOptional({ description: "Inbound errors" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  errIn?: number;

  @ApiPropertyOptional({ description: "Outbound errors" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  errOut?: number;

  @ApiPropertyOptional({ description: "Inbound drops" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dropIn?: number;

  @ApiPropertyOptional({ description: "Outbound drops" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dropOut?: number;

  @ApiPropertyOptional({ description: "Bytes sent rate (bytes/sec)" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bytesSentRate?: number;

  @ApiPropertyOptional({ description: "Bytes received rate (bytes/sec)" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  bytesRecvRate?: number;
}

/**
 * Load Average DTO
 */
export class LoadAvgDto {
  @ApiProperty({ description: "1-minute load average", example: 1.5 })
  @IsNumber()
  @Min(0)
  load1: number;

  @ApiProperty({ description: "5-minute load average", example: 1.2 })
  @IsNumber()
  @Min(0)
  load5: number;

  @ApiProperty({ description: "15-minute load average", example: 1.0 })
  @IsNumber()
  @Min(0)
  load15: number;
}

/**
 * Page Faults DTO - From /proc/vmstat
 */
export class PageFaultsDto {
  @ApiProperty({ description: "Major page faults", example: 1000 })
  @IsNumber()
  @Min(0)
  major: number;

  @ApiProperty({ description: "Minor page faults", example: 50000 })
  @IsNumber()
  @Min(0)
  minor: number;
}

/**
 * TCP Metrics DTO - From /proc/net/snmp and netstat
 */
export class TcpMetricsDto {
  @ApiPropertyOptional({ description: "Established connections" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  established?: number;

  @ApiPropertyOptional({ description: "TIME_WAIT connections" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  timeWait?: number;

  @ApiPropertyOptional({ description: "CLOSE_WAIT connections" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  closeWait?: number;

  @ApiPropertyOptional({ description: "LISTEN connections" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  listen?: number;

  @ApiProperty({ description: "TCP retransmits count", example: 150 })
  @IsNumber()
  @Min(0)
  retransmits: number;
}

/**
 * Container Context DTO
 */
export class ContainerContextDto {
  @ApiPropertyOptional({ description: "Container name" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: "Container image" })
  @IsOptional()
  @IsString()
  image?: string;
}

/**
 * Agent Host Metrics DTO - Complete metrics from TFO-Agent
 * Maps to collector.SystemInfo in telemetryflow-agent
 */
export class AgentHostMetricsDto {
  @ApiPropertyOptional({ description: "CPU metrics", type: CpuMetricsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CpuMetricsDto)
  cpu?: CpuMetricsDto;

  @ApiPropertyOptional({
    description: "Memory metrics",
    type: MemoryMetricsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => MemoryMetricsDto)
  memory?: MemoryMetricsDto;

  @ApiPropertyOptional({
    description: "Disk metrics array",
    type: [DiskMetricsDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiskMetricsDto)
  disk?: DiskMetricsDto[];

  @ApiPropertyOptional({
    description: "Network metrics array",
    type: [NetworkMetricsDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NetworkMetricsDto)
  network?: NetworkMetricsDto[];

  @ApiPropertyOptional({ description: "Load average", type: LoadAvgDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LoadAvgDto)
  loadAvg?: LoadAvgDto;

  @ApiPropertyOptional({ description: "Page faults", type: PageFaultsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PageFaultsDto)
  pageFaults?: PageFaultsDto;

  @ApiPropertyOptional({
    description: "TCP connection metrics",
    type: TcpMetricsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TcpMetricsDto)
  tcp?: TcpMetricsDto;

  @ApiPropertyOptional({
    description: "System calls count aggregated from all processes",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  systemCalls?: number;

  @ApiPropertyOptional({
    description: "Container context",
    type: ContainerContextDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContainerContextDto)
  container?: ContainerContextDto;

  @ApiPropertyOptional({
    description: "Additional metrics not covered by typed fields",
  })
  @IsOptional()
  @IsObject()
  extra?: Record<string, unknown>;
}
