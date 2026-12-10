import {
  IsString, IsInt, IsOptional, IsObject, Min, Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInstanceDto {
  @ApiProperty({ description: 'Instance display name', example: 'prod-ch-01' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'ClickHouse hostname or IP', example: 'ch-cluster.internal' })
  @IsString()
  host: string;

  @ApiPropertyOptional({ description: 'HTTP port', default: 8123, example: 8123 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  httpPort?: number = 8123;

  @ApiPropertyOptional({ description: 'Native TCP port', default: 9000, example: 9000 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(65535)
  nativePort?: number = 9000;

  @ApiPropertyOptional({ description: 'ClickHouse cluster name', example: 'prod_cluster' })
  @IsOptional() @IsString()
  clusterName?: string;

  @ApiPropertyOptional({ description: 'Instance metadata' })
  @IsOptional() @IsObject()
  metadata?: Record<string, unknown>;
}
