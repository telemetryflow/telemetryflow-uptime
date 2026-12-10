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

export class RegisterQueueKafkaInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Kafka broker host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'Kafka broker port', default: 9092 })
  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @ApiPropertyOptional({ description: 'SASL/SCRAM username' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ description: 'SASL/SCRAM password' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Enable TLS/SSL', default: false })
  @IsOptional()
  @IsBoolean()
  tlsEnabled?: boolean;

  @ApiPropertyOptional({ description: 'SASL mechanism (e.g. PLAIN, SCRAM-SHA-512)' })
  @IsOptional()
  @IsString()
  saslMechanism?: string;

  @ApiPropertyOptional({
    description: 'Bootstrap servers ({ host, port }[])',
    type: 'array',
  })
  @IsOptional()
  bootstrapServers?: Array<{ host: string; port: number }>;

  @ApiPropertyOptional({ description: 'Confluent Schema Registry URL' })
  @IsOptional()
  @IsString()
  schemaRegistryUrl?: string;

  @ApiPropertyOptional({ description: 'Arbitrary metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
