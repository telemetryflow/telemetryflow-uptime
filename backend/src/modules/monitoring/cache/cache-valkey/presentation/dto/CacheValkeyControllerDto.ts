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

export class RegisterCacheValkeyInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Valkey host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'Valkey port' })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'Valkey username (ACL)' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'Valkey password' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Valkey database index', default: 0 })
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
