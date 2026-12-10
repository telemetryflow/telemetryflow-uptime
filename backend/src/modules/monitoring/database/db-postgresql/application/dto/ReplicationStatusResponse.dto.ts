import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class StandbyInfoDto {
  @ApiPropertyOptional({ description: 'Standby application name' })
  applicationName?: string;

  @ApiPropertyOptional({ description: 'Standby client address' })
  clientAddr?: string;

  @ApiPropertyOptional({ description: 'Replication lag in seconds' })
  lagSeconds?: number;

  @ApiPropertyOptional({ description: 'Replication state (e.g. "streaming")' })
  state?: string;

  @ApiPropertyOptional({ description: 'WAL sent LSN' })
  sentLsn?: string;

  @ApiPropertyOptional({ description: 'WAL write LSN' })
  writeLsn?: string;

  @ApiPropertyOptional({ description: 'WAL flush LSN' })
  flushLsn?: string;

  @ApiPropertyOptional({ description: 'WAL replay LSN' })
  replayLsn?: string;
}

class ReplicationSlotDto {
  @ApiProperty({ description: 'Slot name' })
  slotName: string;

  @ApiProperty({ description: 'Slot type (physical or logical)' })
  slotType: 'physical' | 'logical';

  @ApiProperty({ description: 'Whether the slot is active' })
  active: boolean;

  @ApiPropertyOptional({ description: 'Restart LSN' })
  restartLsn?: string;

  @ApiPropertyOptional({ description: 'Lag in bytes' })
  lagBytes?: number;

  @ApiPropertyOptional({ description: 'Lag in seconds' })
  lagSeconds?: number;

  @ApiPropertyOptional({ description: 'Whether the slot is orphaned (inactive)' })
  isOrphaned?: boolean;
}

export class ReplicationStatusResponseDto {
  @ApiProperty({ description: 'Whether this instance is a primary' })
  isPrimary: boolean;

  @ApiPropertyOptional({ description: 'Connected standbys', type: [StandbyInfoDto] })
  standbys?: StandbyInfoDto[];

  @ApiPropertyOptional({ description: 'Replication slots', type: [ReplicationSlotDto] })
  slots?: ReplicationSlotDto[];
}
