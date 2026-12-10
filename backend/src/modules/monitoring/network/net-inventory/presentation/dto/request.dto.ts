import {
  IsString, IsEnum, IsIP, IsOptional, IsNumber, IsArray,
  ValidateNested, IsBoolean, IsIn, Min, Max, IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PartialType } from '@nestjs/swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DEVICE_TYPES, DeviceType } from '../../domain/value-objects/DeviceType';
import { NETWORK_PROTOCOLS, NetworkProtocol } from '../../domain/value-objects/NetworkProtocol';
import { PROVIDERS, Provider } from '../../domain/value-objects/Provider';
import { ENVIRONMENT_TYPES, EnvironmentType } from '../../domain/value-objects/EnvironmentType';

export class TagDto {
  @ApiProperty() @IsString() key: string;
  @ApiProperty() @IsString() value: string;
}

export class RegisterDeviceDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ enum: DEVICE_TYPES }) @IsEnum(DEVICE_TYPES) type: DeviceType;
  @ApiProperty() @IsString() vendor: string;
  @ApiProperty() @IsString() ipAddress: string;
  @ApiProperty({ enum: NETWORK_PROTOCOLS }) @IsEnum(NETWORK_PROTOCOLS) connectionProtocol: NetworkProtocol;
  @ApiPropertyOptional() @IsOptional() @IsString() displayName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() model?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() firmwareVersion?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() serialNumber?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() managementIp?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() hostname?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() port?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() site?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() rack?: string;
  @ApiPropertyOptional({ enum: ENVIRONMENT_TYPES }) @IsOptional() @IsEnum(ENVIRONMENT_TYPES) environment?: EnvironmentType;
  @ApiPropertyOptional({ enum: PROVIDERS }) @IsOptional() @IsEnum(PROVIDERS) provider?: Provider;
  @ApiPropertyOptional() @IsOptional() @IsString() region?: string;
  @ApiPropertyOptional() @IsOptional() connectionConfig?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() collectionConfig?: Record<string, unknown>;
  @ApiPropertyOptional() @IsOptional() @IsString() agentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() workspaceId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() tenantId?: string;
  @ApiPropertyOptional({ type: [TagDto] }) @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => TagDto) tags?: TagDto[];
}

export class UpdateDeviceDto extends PartialType(RegisterDeviceDto) {}

export class ListDevicesQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() type?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() site?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() environment?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsNumber() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 20 }) @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(200) limit?: number;
}

export class TestReachabilityAdHocDto {
  @ApiProperty() @IsString() ipAddress: string;
  @ApiProperty({ enum: NETWORK_PROTOCOLS }) @IsEnum(NETWORK_PROTOCOLS) connectionProtocol: NetworkProtocol;
  @ApiPropertyOptional() @IsOptional() @IsNumber() port?: number;
  @ApiPropertyOptional() @IsOptional() credentials?: Record<string, unknown>;
}

export class BulkOperationDto {
  @ApiProperty({ type: [String] }) @IsArray() @IsUUID('4', { each: true }) ids: string[];
  @ApiProperty({ enum: ['delete', 'maintenance', 'resume'] }) @IsIn(['delete', 'maintenance', 'resume']) operation: 'delete' | 'maintenance' | 'resume';
}

export class ManageTagsDto {
  @ApiProperty({ type: [TagDto] }) @IsArray() @ValidateNested({ each: true }) @Type(() => TagDto) tags: TagDto[];
}

export class CreateMonitoringRuleDto {
  @ApiProperty() @IsString() metric: string;
  @ApiProperty() @IsString() operator: string;
  @ApiProperty() @IsNumber() threshold: number;
  @ApiProperty() @IsString() severity: string;
}

export class UpdateMonitoringRuleDto {
  @ApiPropertyOptional() @IsOptional() @IsString() metric?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() operator?: string;
  @ApiPropertyOptional() @IsOptional() @IsNumber() threshold?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() severity?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
}
