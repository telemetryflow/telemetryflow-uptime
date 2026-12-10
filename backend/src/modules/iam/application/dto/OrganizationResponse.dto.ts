import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class IamOrganizationResponseDto {
  @ApiProperty({ example: '00000001-0000-0000-0000-000000000001' })
  id: string;

  @ApiProperty({ example: 'TelemetriData' })
  name: string;

  @ApiProperty({ example: 'devopscorner' })
  code: string;

  @ApiPropertyOptional({ example: 'Telemetri Data Indonesia organization' })
  description: string | null;

  @ApiPropertyOptional({ example: 'telemetridata.id' })
  domain: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '00000001-0000-0000-0000-000000000001' })
  regionId: string;
}
