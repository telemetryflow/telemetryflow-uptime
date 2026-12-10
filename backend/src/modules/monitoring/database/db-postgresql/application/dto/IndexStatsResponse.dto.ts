import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class IndexStatsResponseDto {
  @ApiProperty({ description: 'Schema name' })
  schemaname: string;

  @ApiProperty({ description: 'Table name' })
  tablename: string;

  @ApiPropertyOptional({ description: 'Index name' })
  indexname?: string;

  @ApiPropertyOptional({ description: 'Index scan count' })
  idxScan?: number;

  @ApiProperty({ description: 'Whether the index is unused (zero scans)' })
  isUnused: boolean;

  @ApiPropertyOptional({ description: 'Bloat percentage' })
  bloatPct?: number;

  @ApiPropertyOptional({ description: 'Index size in bytes' })
  indexSize?: number;

  @ApiPropertyOptional({ description: 'Database name' })
  dbname?: string;

  @ApiPropertyOptional({ description: 'Timestamp of the sample' })
  timestamp?: Date;
}
