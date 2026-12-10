import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class VacuumProgressDto {
  @ApiPropertyOptional({ description: 'Table being vacuumed' })
  tablename?: string;

  @ApiPropertyOptional({ description: 'Schema of the table' })
  schemaname?: string;

  @ApiPropertyOptional({ description: 'Phase of vacuum (e.g. "scanning heap")' })
  phase?: string;

  @ApiPropertyOptional({ description: 'Heap tuples processed' })
  heapTuplesProcessed?: number;

  @ApiPropertyOptional({ description: 'Total heap tuples' })
  heapTuplesTotal?: number;

  @ApiPropertyOptional({ description: 'Progress percentage (0-100)' })
  progressPct?: number;
}

export class VacuumStatusResponseDto {
  @ApiProperty({ description: 'Number of active autovacuum workers' })
  workersActive: number;

  @ApiProperty({ description: 'Number of tables needing vacuum' })
  tablesNeedingVacuum: number;

  @ApiProperty({ description: 'XID age as percentage toward wraparound (0-100)' })
  xidAgePct: number;

  @ApiProperty({ description: 'Total dead tuples across all databases' })
  deadTuplesTotal: number;

  @ApiPropertyOptional({ description: 'Active vacuum progress entries', type: [VacuumProgressDto] })
  vacuumProgress?: VacuumProgressDto[];
}
