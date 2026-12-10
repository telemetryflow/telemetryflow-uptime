import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class QueryPerformanceDto {
  @ApiProperty({ description: 'Query ID from pg_stat_statements' })
  queryid: number;

  @ApiProperty({ description: 'Normalized query fingerprint' })
  fingerprint: string;

  @ApiPropertyOptional({ description: 'Full query text' })
  queryText?: string;

  @ApiProperty({ description: 'Number of times executed' })
  calls: number;

  @ApiProperty({ description: 'Total execution time in ms' })
  totalExecTimeMs: number;

  @ApiProperty({ description: 'Mean execution time in ms' })
  meanExecTimeMs: number;

  @ApiPropertyOptional({ description: 'Min execution time in ms' })
  minExecTimeMs?: number;

  @ApiPropertyOptional({ description: 'Max execution time in ms' })
  maxExecTimeMs?: number;

  @ApiProperty({ description: 'Rows affected' })
  rows: number;

  @ApiPropertyOptional({ description: 'Shared blocks hit percentage (cache hit ratio)' })
  sharedBlksHitPct?: number;

  @ApiPropertyOptional({ description: 'Database name' })
  dbname?: string;

  @ApiPropertyOptional({ description: 'User who executed the query' })
  usename?: string;

  @ApiPropertyOptional({ description: 'Timestamp of the latest sample' })
  timestamp?: Date;
}
