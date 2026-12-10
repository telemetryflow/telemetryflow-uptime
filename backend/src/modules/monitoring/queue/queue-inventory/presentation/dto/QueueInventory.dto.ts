import { IsString, IsOptional, IsInt, Min, Max, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

const QUEUE_TYPES = ['kafka', 'confluent-kafka', 'rabbitmq', 'nats-core', 'nats-jetstream', 'mqtt', 'pub-sub'] as const;
const QUEUE_STATUSES = ['healthy', 'degraded', 'unreachable', 'unknown'] as const;

export class ListQueueInstancesQueryDto {
  @ApiPropertyOptional({ enum: QUEUE_TYPES, description: 'Filter by queue type' })
  @IsOptional()
  @IsString()
  @IsIn(QUEUE_TYPES)
  readonly type?: string;

  @ApiPropertyOptional({ enum: QUEUE_STATUSES, description: 'Filter by status' })
  @IsOptional()
  @IsString()
  @IsIn(QUEUE_STATUSES)
  readonly status?: string;

  @ApiPropertyOptional({ description: 'Search by name or host' })
  @IsOptional()
  @IsString()
  readonly search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  readonly page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  readonly pageSize?: number;
}
