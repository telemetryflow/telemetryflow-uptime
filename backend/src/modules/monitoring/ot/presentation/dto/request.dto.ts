import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional, IsString, IsInt, Min, Max, IsArray, IsNumber, IsUUID,
  ValidateNested, ArrayMinSize, IsISO8601,
} from 'class-validator';
import { Type } from 'class-transformer';

// ── Read query DTOs ───────────────────────────────────────────────────────────
export class ListOtDevicesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by protocol' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Filter by status (up/degraded/down/unknown)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by Purdue level (0–5)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  purdueLevel?: number;

  @ApiPropertyOptional({ description: 'Free-text search on name / IP' })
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

export class ListOtAssetsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Filter by protocol' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Free-text search on IP / vendor / model' })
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

export class ListOtTagsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by device id' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: 'Filter by quality (good/bad/uncertain)' })
  @IsOptional()
  @IsString()
  quality?: string;

  @ApiPropertyOptional({ description: 'Free-text search on tag name / address' })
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

export class GetOtTagValuesQueryDto {
  @ApiPropertyOptional({ description: 'ISO-8601 window start' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 window end' })
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class ListOtAlarmsQueryDto {
  @ApiPropertyOptional({ description: 'ISO-8601 window start' })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 window end' })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({ description: 'Minimum severity (0–255)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(255)
  severity?: number;

  @ApiPropertyOptional({ description: 'Filter by device id' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: 'Filter by alarm state' })
  @IsOptional()
  @IsString()
  state?: string;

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

// ── Tag-value ingestion ─────────────────────────────────────────────────────────
export class TagValueSampleDto {
  @ApiProperty({ description: 'OT device id emitting the tag' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'OT tag id' })
  @IsUUID()
  tagId: string;

  @ApiProperty({ description: 'Tag name' })
  @IsString()
  tagName: string;

  @ApiProperty({ description: 'Sampled value' })
  @Type(() => Number)
  @IsNumber()
  value: number;

  @ApiPropertyOptional({ description: 'Quality (good/bad/uncertain); defaults good' })
  @IsOptional()
  @IsString()
  quality?: string;

  @ApiPropertyOptional({ description: 'Unit; defaults from the tag definition' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 sample time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestTagValuesDto {
  @ApiProperty({ type: [TagValueSampleDto], description: 'Batch of tag samples' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TagValueSampleDto)
  samples: TagValueSampleDto[];
}

// ── Alarm ingestion ─────────────────────────────────────────────────────────────
export class AlarmEventDto {
  @ApiProperty({ description: 'OT device id' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'Device name (denormalised for display)' })
  @IsString()
  deviceName: string;

  @ApiProperty({ description: 'Severity 0–255' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(255)
  severity: number;

  @ApiProperty({ description: 'Alarm type (e.g. cross_zone_violation / device_down)' })
  @IsString()
  alarmType: string;

  @ApiPropertyOptional({ description: 'Related tag name' })
  @IsOptional()
  @IsString()
  tagName?: string;

  @ApiProperty({ description: 'Human-readable alarm message' })
  @IsString()
  message: string;

  @ApiProperty({ description: 'Alarm state (active/cleared/acknowledged/...)' })
  @IsString()
  state: string;

  @ApiPropertyOptional({ description: 'Purdue level (0–5)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  purdueLevel?: number;

  @ApiPropertyOptional({ description: 'ISO-8601 event time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestAlarmsDto {
  @ApiProperty({ type: [AlarmEventDto], description: 'Batch of alarm events' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AlarmEventDto)
  events: AlarmEventDto[];
}

// ── Asset discovery ingestion ────────────────────────────────────────────────────
export class DiscoveredAssetDto {
  @ApiProperty({ description: 'Discovered asset IP address' })
  @IsString()
  ipAddress: string;

  @ApiPropertyOptional({ description: 'Vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Model' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'Firmware' })
  @IsOptional()
  @IsString()
  firmware?: string;

  @ApiPropertyOptional({ description: 'Protocol' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Discovery method / source' })
  @IsOptional()
  @IsString()
  discoveredVia?: string;
}

export class IngestAssetsDto {
  @ApiProperty({ type: [DiscoveredAssetDto], description: 'Batch of discovered assets' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DiscoveredAssetDto)
  discovered: DiscoveredAssetDto[];
}
