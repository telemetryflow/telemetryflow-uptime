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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterNatsJetstreamInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'NATS server host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'NATS server port', default: 4222 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'NATS monitoring HTTP port', default: 8222 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  monitorPort?: number;

  @ApiPropertyOptional({ description: 'NATS username for authentication' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'NATS password for authentication' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Enable TLS', default: false })
  @IsOptional()
  @IsBoolean()
  tlsEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Number of nodes in the cluster', default: 1 })
  @IsOptional()
  @IsNumber()
  clusterSize?: number;

  @ApiPropertyOptional({ description: 'JetStream domain name (multi-tenant JetStream)' })
  @IsOptional()
  @IsString()
  domain?: string;

  @ApiPropertyOptional({ description: 'Maximum memory storage in bytes for JetStream' })
  @IsOptional()
  @IsNumber()
  maxMemory?: number;

  @ApiPropertyOptional({ description: 'Maximum file storage in bytes for JetStream' })
  @IsOptional()
  @IsNumber()
  maxStorage?: number;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
