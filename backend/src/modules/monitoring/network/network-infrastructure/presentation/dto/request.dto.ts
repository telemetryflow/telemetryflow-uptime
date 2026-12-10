import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ListInfraDevicesQueryDto {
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

  @ApiPropertyOptional({ description: 'Filter by device type' })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiPropertyOptional({ description: 'Filter by status (up/degraded/down/unknown)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Free-text search on name / IP / hostname' })
  @IsOptional()
  @IsString()
  search?: string;
}

export class ListSensorTypesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by protocol' })
  @IsOptional()
  @IsString()
  protocol?: string;

  @ApiPropertyOptional({ description: 'Filter by category' })
  @IsOptional()
  @IsString()
  category?: string;
}

import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray, IsNumber, IsUUID, IsIn, ValidateNested, ArrayMinSize, IsISO8601,
} from 'class-validator';

// ── Sensor reading ingestion ─────────────────────────────────────────────────
export class SensorReadingDto {
  @ApiProperty({ description: 'Target sensor id' })
  @IsUUID()
  sensorId: string;

  @ApiProperty({ description: 'Owning device id' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'Measured value' })
  @IsNumber()
  value: number;

  @ApiPropertyOptional({ description: 'Unit of the value (e.g. %, ms, C)' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: 'Collector-reported status (e.g. ok, error)' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'ISO-8601 sample time; defaults to now' })
  @IsOptional()
  @IsISO8601()
  timestamp?: string;
}

export class IngestSensorReadingsDto {
  @ApiProperty({ type: [SensorReadingDto], description: 'Batch of sensor readings' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SensorReadingDto)
  readings: SensorReadingDto[];
}

// ── Sensor CRUD ──────────────────────────────────────────────────────────────
export class CreateSensorDto {
  @ApiProperty({ description: 'Device the sensor is attached to' })
  @IsUUID()
  deviceId: string;

  @ApiProperty({ description: 'Owning probe id' })
  @IsUUID()
  probeId: string;

  @ApiPropertyOptional({ description: 'Optional device-group id' })
  @IsOptional()
  @IsUUID()
  groupId?: string;

  @ApiProperty({ description: 'Sensor display name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Sensor type key (e.g. cpu, ping, traffic)' })
  @IsString()
  sensorType: string;

  @ApiProperty({ description: 'Protocol (e.g. snmp, icmp, http)' })
  @IsString()
  protocol: string;

  @ApiPropertyOptional({ description: 'Polling interval seconds', default: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(86400)
  pollingInterval?: number;

  @ApiPropertyOptional({ description: 'Warning threshold' })
  @IsOptional()
  @IsNumber()
  warningThreshold?: number;

  @ApiPropertyOptional({ description: 'Error threshold' })
  @IsOptional()
  @IsNumber()
  errorThreshold?: number;

  @ApiPropertyOptional({ description: 'Threshold direction', enum: ['above', 'below'] })
  @IsOptional()
  @IsIn(['above', 'below'])
  thresholdDirection?: string;
}

export class UpdateSensorDto {
  @ApiPropertyOptional({ description: 'Sensor display name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Polling interval seconds' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(86400)
  pollingInterval?: number;

  @ApiPropertyOptional({ description: 'Warning threshold (null to clear)' })
  @IsOptional()
  @IsNumber()
  warningThreshold?: number | null;

  @ApiPropertyOptional({ description: 'Error threshold (null to clear)' })
  @IsOptional()
  @IsNumber()
  errorThreshold?: number | null;

  @ApiPropertyOptional({ description: 'Threshold direction', enum: ['above', 'below'] })
  @IsOptional()
  @IsIn(['above', 'below'])
  thresholdDirection?: string;
}

// ── Sensor time-series ───────────────────────────────────────────────────────
export class GetSensorReadingsQueryDto {
  @ApiProperty({ description: 'Range start (ISO-8601)' })
  @IsISO8601()
  from: string;

  @ApiProperty({ description: 'Range end (ISO-8601)' })
  @IsISO8601()
  to: string;
}

// ── SLA / Availability (Wave 4) ──────────────────────────────────────────────
export class GetSlaQueryDto {
  @ApiProperty({ description: 'Window start (ISO-8601)' })
  @IsISO8601()
  from: string;

  @ApiProperty({ description: 'Window end (ISO-8601)' })
  @IsISO8601()
  to: string;

  @ApiPropertyOptional({ description: 'SLA uptime target percentage (default 99.9)', default: 99.9 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  slaTarget?: number;
}

// ── Auto-Discovery (Wave 3) ──────────────────────────────────────────────────
import { IsBoolean, Matches } from 'class-validator';

/** IPv4 CIDR, e.g. 10.0.0.0/24 — octet-bounded + /0-32 prefix. */
const CIDR_V4_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\/(?:3[0-2]|[12]?\d)$/;

export class CreateDiscoveryJobDto {
  @ApiProperty({ description: 'Owning probe id (runs the scan)' })
  @IsUUID()
  probeId: string;

  @ApiProperty({ description: 'IPv4 CIDR range to scan, e.g. 10.0.0.0/24' })
  @IsString()
  @Matches(CIDR_V4_REGEX, { message: 'cidrRange must be a valid IPv4 CIDR (e.g. 10.0.0.0/24)' })
  cidrRange: string;

  @ApiProperty({ description: 'Probe protocols to attempt', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  protocols: string[];

  @ApiPropertyOptional({ description: 'Auto-register newly discovered devices', default: false })
  @IsOptional()
  @IsBoolean()
  autoRegister?: boolean;
}

export class ListDiscoveryJobsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by status', enum: ['pending', 'running', 'completed', 'failed'] })
  @IsOptional()
  @IsIn(['pending', 'running', 'completed', 'failed'])
  status?: string;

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

export class DiscoveryCandidateDto {
  @ApiProperty({ description: 'Discovered host IP' })
  @IsString()
  ip: string;

  @ApiPropertyOptional({ description: 'Resolved hostname' })
  @IsOptional()
  @IsString()
  hostname?: string;

  @ApiPropertyOptional({ description: 'SNMP sysObjectID' })
  @IsOptional()
  @IsString()
  sysObjectId?: string;

  @ApiPropertyOptional({ description: 'SNMP sysDescr' })
  @IsOptional()
  @IsString()
  sysDescr?: string;

  @ApiPropertyOptional({ description: 'Detected vendor' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Detected model' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ description: 'Detected device type' })
  @IsOptional()
  @IsString()
  deviceType?: string;
}

export class SubmitDiscoveryResultsDto {
  @ApiProperty({ description: 'Total hosts scanned by the probe' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  hostsScanned: number;

  @ApiProperty({ type: [DiscoveryCandidateDto], description: 'Discovered candidate hosts' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiscoveryCandidateDto)
  candidates: DiscoveryCandidateDto[];
}

// ── Device Templates (Wave 3 CRUD) ───────────────────────────────────────────
export class SensorBundleItemDto {
  @ApiProperty({ description: 'Sensor type key (e.g. cpu, ping, traffic)' })
  @IsString()
  sensorType: string;

  @ApiProperty({ description: 'Protocol (e.g. snmp, icmp, http)' })
  @IsString()
  protocol: string;

  @ApiPropertyOptional({ description: 'Warning threshold' })
  @IsOptional()
  @IsNumber()
  warningThreshold?: number;

  @ApiPropertyOptional({ description: 'Error threshold' })
  @IsOptional()
  @IsNumber()
  errorThreshold?: number;

  @ApiPropertyOptional({ description: 'Threshold direction', enum: ['above', 'below'] })
  @IsOptional()
  @IsIn(['above', 'below'])
  thresholdDirection?: string;
}

export class CreateDeviceTemplateDto {
  @ApiProperty({ description: 'Vendor this template targets' })
  @IsString()
  vendor: string;

  @ApiProperty({ description: 'Model match pattern (regex-ish / substring)' })
  @IsString()
  modelPattern: string;

  @ApiProperty({ description: 'Template display name' })
  @IsString()
  name: string;

  @ApiProperty({ type: [SensorBundleItemDto], description: 'Sensors provisioned on match' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SensorBundleItemDto)
  sensorBundle: SensorBundleItemDto[];
}

export class UpdateDeviceTemplateDto {
  @ApiPropertyOptional({ description: 'Vendor this template targets' })
  @IsOptional()
  @IsString()
  vendor?: string;

  @ApiPropertyOptional({ description: 'Model match pattern (regex-ish / substring)' })
  @IsOptional()
  @IsString()
  modelPattern?: string;

  @ApiPropertyOptional({ description: 'Template display name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ type: [SensorBundleItemDto], description: 'Sensors provisioned on match' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SensorBundleItemDto)
  sensorBundle?: SensorBundleItemDto[];
}
