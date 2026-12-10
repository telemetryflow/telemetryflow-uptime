import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationChannelResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  config: Record<string, unknown>;

  @ApiProperty()
  enabled: boolean;

  @ApiProperty()
  verified: boolean;

  @ApiPropertyOptional({ nullable: true })
  lastTestedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
