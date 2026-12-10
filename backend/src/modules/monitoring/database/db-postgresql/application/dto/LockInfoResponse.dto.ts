import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class LockByTypeDto {
  @ApiPropertyOptional({ description: 'Lock type (e.g. "relation", "transactionid")' })
  lockType?: string;

  @ApiPropertyOptional({ description: 'Number of locks of this type' })
  count?: number;
}

class BlockingTreeEntryDto {
  @ApiPropertyOptional({ description: 'Blocked PID' })
  blockedPid?: number;

  @ApiPropertyOptional({ description: 'Blocking PID' })
  blockingPid?: number;

  @ApiPropertyOptional({ description: 'Blocked query' })
  blockedQuery?: string;

  @ApiPropertyOptional({ description: 'Blocking query' })
  blockingQuery?: string;

  @ApiPropertyOptional({ description: 'Wait duration in seconds' })
  waitSeconds?: number;

  @ApiPropertyOptional({ description: 'Lock type' })
  lockType?: string;

  @ApiPropertyOptional({ description: 'Relation being locked' })
  relation?: string;
}

export class LockInfoResponseDto {
  @ApiProperty({ description: 'Total lock count' })
  lockCount: number;

  @ApiProperty({ description: 'Number of blocked sessions' })
  blockedCount: number;

  @ApiPropertyOptional({ description: 'Longest wait time in seconds' })
  longestWaitSec?: number;

  @ApiPropertyOptional({ description: 'Locks grouped by type', type: [LockByTypeDto] })
  locksByType?: LockByTypeDto[];

  @ApiPropertyOptional({ description: 'Blocking tree showing blocker/blocked relationships', type: [BlockingTreeEntryDto] })
  blockingTree?: BlockingTreeEntryDto[];
}
