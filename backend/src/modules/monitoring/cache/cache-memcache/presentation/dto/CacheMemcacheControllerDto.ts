import {
  IsString,
  IsNumber,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsObject,
  IsBoolean,
} from 'class-validator';
import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';

export class RegisterCacheMemcacheInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Memcache host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'Memcache port' })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'Memcache username (SASL)' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'Memcache password (SASL)' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Memcache database index', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  database?: number;

  @ApiPropertyOptional({ description: 'Enable TLS', default: false })
  @IsOptional()
  @IsBoolean()
  tlsEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Sentinel nodes ({ host, port }[])',
    type: 'array',
  })
  @IsOptional()
  sentinels?: Array<{ host: string; port: number }>;

  @ApiPropertyOptional({
    description: 'Cluster nodes ({ host, port }[])',
    type: 'array',
  })
  @IsOptional()
  clusterNodes?: Array<{ host: string; port: number }>;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
