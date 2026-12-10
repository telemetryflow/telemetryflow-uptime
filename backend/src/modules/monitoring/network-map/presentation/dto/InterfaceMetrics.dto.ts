import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

/**
 * One SNMP interface sample. Decorated so the global ValidationPipe
 * (whitelist:true) keeps these fields instead of stripping them.
 */
export class InterfaceMetricSampleDto {
  @IsString() deviceId!: string;
  @IsOptional() @IsString() deviceName?: string;
  @IsInt() ifIndex!: number;
  @IsOptional() @IsString() ifName?: string;
  @IsOptional() @IsNumber() ifSpeedBps?: number;
  @IsOptional() @IsNumber() inOctets?: number;
  @IsOptional() @IsNumber() outOctets?: number;
  @IsOptional() @IsNumber() inErrors?: number;
  @IsOptional() @IsNumber() outErrors?: number;
  @IsOptional() @IsNumber() inDiscards?: number;
  @IsOptional() @IsNumber() outDiscards?: number;
  @IsOptional() @IsNumber() inUtilizationPct?: number;
  @IsOptional() @IsNumber() outUtilizationPct?: number;
  @IsOptional() @IsString() operStatus?: string;
  @IsOptional() @IsString() timestamp?: string;
}

export class InterfaceMetricsIngestionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InterfaceMetricSampleDto)
  samples!: InterfaceMetricSampleDto[];
}
