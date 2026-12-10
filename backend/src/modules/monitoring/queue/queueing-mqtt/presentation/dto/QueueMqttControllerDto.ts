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

export class RegisterQueueMqttInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'MQTT host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'MQTT TCP port', default: 1883 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'MQTT username' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'MQTT password' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Enable TLS/SSL', default: false })
  @IsOptional()
  @IsBoolean()
  tlsEnabled?: boolean;

  @ApiPropertyOptional({ description: 'MQTT over WebSocket port', default: 9001 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  websocketPort?: number;

  @ApiPropertyOptional({ description: 'MQTT protocol version (3.1.1 / 5)', default: '5' })
  @IsOptional()
  @IsString()
  protocolVersion?: string;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
