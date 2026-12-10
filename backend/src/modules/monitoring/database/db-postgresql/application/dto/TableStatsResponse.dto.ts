import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TableSizeDto {
  @ApiPropertyOptional({ description: 'Table size in bytes' })
  tableSizeBytes?: number;

  @ApiPropertyOptional({ description: 'Total size including indexes in bytes' })
  totalSizeBytes?: number;

  @ApiPropertyOptional({ description: 'Bloat size in bytes' })
  bloatBytes?: number;

  @ApiPropertyOptional({ description: 'Bloat percentage' })
  bloatPct?: number;
}

class VacuumDatesDto {
  @ApiPropertyOptional({ description: 'Last manual vacuum' })
  lastVacuum?: Date | null;

  @ApiPropertyOptional({ description: 'Last autovacuum' })
  lastAutovacuum?: Date | null;

  @ApiPropertyOptional({ description: 'Last manual analyze' })
  lastAnalyze?: Date | null;

  @ApiPropertyOptional({ description: 'Last autoanalyze' })
  lastAutoanalyze?: Date | null;
}

export class TableStatsResponseDto {
  @ApiProperty({ description: 'Schema name' })
  schemaname: string;

  @ApiProperty({ description: 'Table name' })
  tablename: string;

  @ApiProperty({ description: 'Live tuple count' })
  liveTup: number;

  @ApiProperty({ description: 'Dead tuple count' })
  deadTup: number;

  @ApiProperty({ description: 'Dead tuple ratio (0-1)' })
  deadTupleRatio: number;

  @ApiProperty({ description: 'Sequential scan count' })
  seqScan: number;

  @ApiProperty({ description: 'Index scan count' })
  idxScan: number;

  @ApiPropertyOptional({ description: 'Table sizes and bloat' })
  sizes?: TableSizeDto;

  @ApiPropertyOptional({ description: 'Vacuum and analyze dates' })
  vacuumDates?: VacuumDatesDto;

  @ApiPropertyOptional({ description: 'Database name' })
  dbname?: string;

  @ApiPropertyOptional({ description: 'Timestamp of the sample' })
  timestamp?: Date;
}
