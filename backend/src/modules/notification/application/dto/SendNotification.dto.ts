import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsObject,
  IsIn,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendNotificationDto {
  @ApiProperty({ description: 'ID of the notification channel to use' })
  @IsString()
  @IsNotEmpty()
  channelId: string;

  @ApiProperty({ description: 'Channel type', enum: ['email', 'slack', 'webhook', 'pagerduty', 'teams'] })
  @IsIn(['email', 'slack', 'webhook', 'pagerduty', 'teams'])
  channelType: string;

  @ApiProperty({ description: 'Notification subject / title', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  subject: string;

  @ApiProperty({ description: 'Notification body (plain text or HTML)', maxLength: 100000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100000)
  body: string;

  @ApiPropertyOptional({ description: 'Template name to render instead of raw body' })
  @IsString()
  @IsOptional()
  templateName?: string;

  @ApiPropertyOptional({ description: 'Data passed into the template variables' })
  @IsObject()
  @IsOptional()
  templateData?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Additional metadata stored in the notification log' })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;
}
