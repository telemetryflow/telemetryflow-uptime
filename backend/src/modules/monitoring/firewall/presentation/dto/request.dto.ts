import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional, IsString, IsInt, Min, Max, IsArray, IsNumber, IsUUID,
  ValidateNested, ArrayMinSize, IsISO8601,
} from 'class-validator';
import { Type } from 'class-transformer';

// ── Read query DTOs ───────────────────────────────────────────────────────────
export class ListFirewallDevicesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Filter by status (up/degraded/down/unknown)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Free-text search on name / mgmt IP' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Max rows to return', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ description: 'Row offset', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class ListFirewallThreatsQueryDto {
  @ApiPropertyOptional({ description: 'ISO-8601 window start' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 window end' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ description: 'Minimum severity (0–10)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  severity?: number;

  @ApiPropertyOptional({ description: 'Filter by threat type' })
  @IsOptional()
  @IsString()
  threatType?: string;

  @ApiPropertyOptional({ description: 'Filter by source IP' })
  @IsOptional()
  @IsString()
  srcIp?: string;

  @ApiPropertyOptional({ description: 'Filter by destination IP' })
  @IsOptional()
  @IsString()
  dstIp?: string;

  @ApiPropertyOptional({ description: 'Filter by device id' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: 'Filter by MITRE technique id' })
  @IsOptional()
  @IsString()
  mitreTechnique?: string;

  @ApiPropertyOptional({ description: 'Max rows to return', default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiPropertyOptional({ description: 'Row offset', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

// ── Threat ingestion ──────────────────────────────────────────────────────────
export class ThreatEventDto {
  @ApiProperty({ description: 'Firewall device id emitting the threat' })
  @IsUUID()
  deviceId: string;

  @ApiPropertyOptional({ description: 'Firewall vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Severity 0–10 (defaults from threat type)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  severity?: number;

  @ApiProperty({ description: 'Threat type / signature family' })
  @IsString()
  threatType: string;

  @ApiProperty({ description: 'Source IP' })
  @IsString()
  srcIp: string;

  @ApiPropertyOptional({ description: 'Source port' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(65535)
  srcPort?: number;

  @ApiProperty({ description: 'Destination IP' })
  @IsString()
  dstIp: string;

  @ApiPropertyOptional({ description: 'Destination port' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(65535)
  dstPort?: number;

  @ApiPropertyOptional({ description: 'Protocol (tcp/udp/icmp/...)' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Application' })
  @IsOptional()
  @IsString()
  application?: string;

  @ApiPropertyOptional({ description: 'URL category' })
  @IsOptional()
  @IsString()
  urlCategory?: string;

  @ApiProperty({ description: 'Firewall action (allow/deny/drop/block)' })
  @IsString()
  action: string;

  @ApiPropertyOptional({ description: 'Matched rule name' })
  @IsOptional()
  @IsString()
  ruleName?: string;

  @ApiPropertyOptional({ description: 'Vendor threat id' })
  @IsOptional()
  @IsString()
  threatId?: string;

  @ApiPropertyOptional({ description: 'Vendor threat name' })
  @IsOptional()
  @IsString()
  threatName?: string;

  @ApiPropertyOptional({ description: 'MITRE technique id (auto-resolved if omitted)' })
  @IsOptional()
  @IsString()
  mitreTechnique?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 event time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestThreatsDto {
  @ApiProperty({ type: [ThreatEventDto], description: 'Batch of threat events' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ThreatEventDto)
  events: ThreatEventDto[];
}

// ── Session ingestion ─────────────────────────────────────────────────────────
export class SessionSampleDto {
  @ApiProperty({ description: 'Firewall device id' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'Active sessions' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  activeSessions: number;

  @ApiProperty({ description: 'Session-table limit' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sessionLimit: number;

  @ApiPropertyOptional({ description: 'Utilisation % (derived if omitted)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sessionUtilizationPct?: number;

  @ApiPropertyOptional({ description: 'Connections per second' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  cps?: number;

  @ApiPropertyOptional({ description: 'TCP sessions' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  tcpSessions?: number;

  @ApiPropertyOptional({ description: 'UDP sessions' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  udpSessions?: number;

  @ApiPropertyOptional({ description: 'ICMP sessions' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  icmpSessions?: number;

  @ApiPropertyOptional({ description: 'ISO-8601 sample time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestSessionsDto {
  @ApiProperty({ type: [SessionSampleDto], description: 'Batch of session samples' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SessionSampleDto)
  samples: SessionSampleDto[];
}

// ── Rule-hit ingestion ────────────────────────────────────────────────────────
export class RuleHitDto {
  @ApiProperty({ description: 'Firewall device id' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'Firewall rule id' })
  @IsUUID()
  ruleId: string;

  @ApiPropertyOptional({ description: 'Rule name' })
  @IsOptional()
  @IsString()
  ruleName?: string;

  @ApiProperty({ description: 'Cumulative hit count' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  hitCount: number;

  @ApiPropertyOptional({ description: 'ISO-8601 sample time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestRuleHitsDto {
  @ApiProperty({ type: [RuleHitDto], description: 'Batch of rule-hit samples' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RuleHitDto)
  hits: RuleHitDto[];
}
