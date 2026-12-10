import { IsArray, IsString, IsDateString, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InstanceMetricsRequestDto {
  @ApiProperty({ description: 'Metric names to query', type: [String] })
  @IsArray()
  @IsString({ each: true })
  metricNames: string[];

  @ApiProperty({ description: 'Start time (ISO 8601)' })
  @IsDateString()
  from: string;

  @ApiProperty({ description: 'End time (ISO 8601)' })
  @IsDateString()
  to: string;

  @ApiPropertyOptional({ description: 'Aggregation step in seconds' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  step?: number;

  @ApiPropertyOptional({ description: 'Timezone for time-based grouping (IANA)' })
  @IsOptional()
  @IsString()
  timezone?: string;
}
