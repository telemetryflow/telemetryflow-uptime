import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsBoolean, IsNumber, IsOptional, IsIn, IsArray, IsUUID, Min, Max } from 'class-validator';

export class CreateDetectionRuleRequestDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  metricName: string;

  @ApiPropertyOptional({ enum: ['metric', 'log', 'trace'], default: 'metric' })
  @IsOptional()
  @IsIn(['metric', 'log', 'trace'])
  signalType?: string = 'metric';

  @ApiPropertyOptional({ enum: ['z-score', 'iqr', 'isolation-forest', 'lstm', 'vae', 'ensemble'], default: 'z-score' })
  @IsOptional()
  @IsIn(['z-score', 'iqr', 'isolation-forest', 'lstm', 'vae', 'ensemble'])
  detectionMethod?: string = 'z-score';

  @ApiPropertyOptional({ default: 4 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(52)
  lookbackWeeks?: number = 4;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  temporalSegmentation?: boolean = true;

  @ApiPropertyOptional({ default: 3.0 })
  @IsOptional()
  @IsNumber()
  warningSigma?: number = 3.0;

  @ApiPropertyOptional({ default: 5.0 })
  @IsOptional()
  @IsNumber()
  criticalSigma?: number = 5.0;

  @ApiPropertyOptional({ default: 30 })
  @IsOptional()
  @IsNumber()
  minDataPoints?: number = 30;

  @ApiPropertyOptional({ default: 0.001 })
  @IsOptional()
  @IsNumber()
  stddevFloor?: number = 0.001;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  createAlertOnAnomaly?: boolean = true;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({ type: [String], description: 'Notification channel IDs to alert on anomaly' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  notificationChannelIds?: string[];
}
