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

export class RegisterNatsCoreInstanceDto {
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

  @ApiPropertyOptional({ description: 'Whether JetStream is enabled on this server' })
  @IsOptional()
  @IsBoolean()
  jetstreamEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
