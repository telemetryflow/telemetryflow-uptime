import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class VMResponseDto {
  @ApiProperty({ description: 'VM ID' })
  id: string;

  @ApiProperty({ description: 'VM name' })
  name: string;

  @ApiPropertyOptional({ description: 'Display name' })
  displayName?: string;

  @ApiPropertyOptional({ description: 'Hostname' })
  hostname?: string;

  @ApiProperty({ description: 'IP addresses', type: [String] })
  ipAddresses: string[];

  @ApiProperty({ description: 'Provider', example: 'aws' })
  provider: string;

  @ApiPropertyOptional({ description: 'Instance type' })
  instanceType?: string;

  @ApiPropertyOptional({ description: 'Region' })
  region?: string;

  @ApiPropertyOptional({ description: 'Zone' })
  zone?: string;

  @ApiProperty({ description: 'VM status', example: 'running' })
  status: string;

  @ApiProperty({ description: 'OS type', example: 'linux' })
  osType: string;

  @ApiPropertyOptional({ description: 'OS name' })
  osName?: string;

  @ApiPropertyOptional({ description: 'OS version' })
  osVersion?: string;

  @ApiPropertyOptional({ description: 'CPU cores' })
  cpuCores?: number;

  @ApiPropertyOptional({ description: 'Memory in GB' })
  memoryGb?: number;

  @ApiPropertyOptional({ description: 'Disk in GB' })
  diskGb?: number;

  @ApiPropertyOptional({ description: 'Agent ID' })
  agentId?: string;

  @ApiProperty({ description: 'Labels', type: 'object', additionalProperties: true })
  labels: Record<string, string>;

  @ApiProperty({ description: 'Tags', type: 'object', additionalProperties: true })
  tags: Record<string, string>;

  @ApiProperty({ description: 'Organization ID' })
  organizationId: string;

  @ApiPropertyOptional({ description: 'Workspace ID' })
  workspaceId?: string;

  @ApiPropertyOptional({ description: 'Tenant ID' })
  tenantId?: string;

  @ApiPropertyOptional({ description: 'Last seen timestamp' })
  lastSeen?: Date;

  @ApiProperty({ description: 'Created timestamp' })
  createdAt: Date;

  @ApiProperty({ description: 'Updated timestamp' })
  updatedAt: Date;
}

export class VMListResponseDto {
  @ApiProperty({ description: 'List of VMs', type: [VMResponseDto] })
  vms: VMResponseDto[];

  @ApiProperty({ description: 'Total count' })
  total: number;

  @ApiProperty({ description: 'Current page' })
  page: number;

  @ApiProperty({ description: 'Items per page' })
  limit: number;

  @ApiProperty({ description: 'Total pages' })
  totalPages: number;
}
