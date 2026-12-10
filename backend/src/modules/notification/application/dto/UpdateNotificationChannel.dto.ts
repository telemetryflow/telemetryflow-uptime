import {
  IsString,
  IsBoolean,
  IsOptional,
  IsObject,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateNotificationChannelDto {
  @ApiPropertyOptional({ description: 'New name for the channel', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Updated channel-specific configuration' })
  @IsObject()
  @IsOptional()
  config?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Enable or disable the channel' })
  @IsBoolean()
  @IsOptional()
  enabled?: boolean;
}
