import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsBoolean, IsNumber, IsOptional, IsIn, IsArray, IsUUID, Min, Max } from 'class-validator';

export class UpdateDetectionRuleRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  metricName?: string;

  @ApiPropertyOptional({ enum: ['metric', 'log', 'trace'] })
  @IsOptional()
  @IsIn(['metric', 'log', 'trace'])
  signalType?: string;

  @ApiPropertyOptional({ enum: ['z-score', 'iqr', 'isolation-forest', 'lstm', 'vae', 'ensemble'] })
  @IsOptional()
  @IsIn(['z-score', 'iqr', 'isolation-forest', 'lstm', 'vae', 'ensemble'])
  detectionMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(52)
  lookbackWeeks?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  temporalSegmentation?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  warningSigma?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  criticalSigma?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  minDataPoints?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  stddevFloor?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  createAlertOnAnomaly?: boolean;

  @ApiPropertyOptional({ type: [String], description: 'Notification channel IDs to alert on anomaly' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  notificationChannelIds?: string[];
}
