import {
  IsString,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsObject,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const CHANNEL_TYPES = ['email', 'slack', 'webhook', 'pagerduty', 'teams'] as const;

export class CreateNotificationChannelDto {
  @ApiProperty({ description: 'Unique name for this channel within the organization', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: 'Channel type', enum: CHANNEL_TYPES })
  @IsIn(CHANNEL_TYPES)
  type: string;

  @ApiProperty({ description: 'Channel-specific configuration (webhookUrl, apiKey, recipients, etc.)' })
  // NOTE: URL values here (e.g. webhookUrl) are SSRF-screened at send-time via assertPublicUrl.
  // A per-type typed-config refactor (nested DTOs per channel type) is tracked as a follow-up.
  @IsObject()
  config: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Whether the channel is active', default: true })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;
}
