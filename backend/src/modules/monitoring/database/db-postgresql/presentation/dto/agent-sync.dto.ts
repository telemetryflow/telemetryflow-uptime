import {
  IsString,
  IsNumber,
  IsOptional,
  IsArray,
  ValidateNested,
  IsObject,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

class AgentMetricDto {
  @IsString() metricName: string;
  @IsNumber() value: number;
  @IsString() instanceHost: string;
  @IsString() dbname: string;
  @IsObject() @IsOptional() labels?: Record<string, string>;
  @IsDateString() @IsOptional() timestamp?: string;
}

class AgentQueryStatDto {
  @IsNumber() queryid: number;
  @IsString() fingerprint: string;
  @IsString() queryText: string;
  @IsString() dbname: string;
  @IsString() usename: string;
  @IsNumber() calls: number;
  @IsNumber() totalExecTimeMs: number;
  @IsNumber() @IsOptional() minExecTimeMs?: number;
  @IsNumber() @IsOptional() maxExecTimeMs?: number;
  @IsNumber() meanExecTimeMs: number;
  @IsNumber() @IsOptional() stddevExecTimeMs?: number;
  @IsNumber() rows: number;
  @IsNumber() @IsOptional() sharedBlksHit?: number;
  @IsNumber() @IsOptional() sharedBlksRead?: number;
  @IsNumber() @IsOptional() sharedBlksDirtied?: number;
  @IsNumber() @IsOptional() sharedBlksWritten?: number;
  @IsNumber() @IsOptional() localBlksHit?: number;
  @IsNumber() @IsOptional() localBlksRead?: number;
  @IsNumber() @IsOptional() tempBlksRead?: number;
  @IsNumber() @IsOptional() tempBlksWritten?: number;
  @IsNumber() @IsOptional() blkReadTimeMs?: number;
  @IsNumber() @IsOptional() blkWriteTimeMs?: number;
  @IsNumber() @IsOptional() walRecords?: number;
  @IsNumber() @IsOptional() walFpi?: number;
  @IsNumber() @IsOptional() walBytes?: number;
}

class AgentTableStatDto {
  @IsString() dbname: string;
  @IsString() schemaname: string;
  @IsString() tablename: string;
  @IsNumber() seqScan: number;
  @IsNumber() @IsOptional() seqTupRead?: number;
  @IsNumber() idxScan: number;
  @IsNumber() @IsOptional() idxTupFetch?: number;
  @IsNumber() nTupIns: number;
  @IsNumber() nTupUpd: number;
  @IsNumber() nTupDel: number;
  @IsNumber() @IsOptional() nTupHotUpd?: number;
  @IsNumber() nLiveTup: number;
  @IsNumber() nDeadTup: number;
  @IsNumber() @IsOptional() tableSizeBytes?: number;
  @IsNumber() @IsOptional() totalSizeBytes?: number;
  @IsNumber() @IsOptional() bloatPct?: number;
  @IsNumber() @IsOptional() bloatBytes?: number;
  @IsDateString() @IsOptional() lastVacuum?: string | null;
  @IsDateString() @IsOptional() lastAutovacuum?: string | null;
  @IsDateString() @IsOptional() lastAnalyze?: string | null;
  @IsDateString() @IsOptional() lastAutoanalyze?: string | null;
}

export class AgentSyncDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AgentMetricDto)
  metrics: AgentMetricDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AgentQueryStatDto)
  @IsOptional()
  queries?: AgentQueryStatDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AgentTableStatDto)
  @IsOptional()
  tableStats?: AgentTableStatDto[];

  @IsDateString()
  @IsOptional()
  timestamp?: string;
}
