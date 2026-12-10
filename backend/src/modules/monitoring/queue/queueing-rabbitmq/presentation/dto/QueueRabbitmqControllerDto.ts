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

export class RegisterQueueRabbitmqInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'RabbitMQ host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'RabbitMQ AMQP port', default: 5672 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'RabbitMQ username' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'RabbitMQ password' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Enable TLS/SSL', default: false })
  @IsOptional()
  @IsBoolean()
  tlsEnabled?: boolean;

  @ApiPropertyOptional({ description: 'Virtual host (vhost)', default: '/' })
  @IsOptional()
  @IsString()
  vhost?: string;

  @ApiPropertyOptional({ description: 'Management plugin port', default: 15672 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  managementPort?: number;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
