import {
  IsString,
  IsOptional,
  IsEnum,
  IsDateString,
} from 'class-validator';

export class QueryMetricsDto {
  @IsString()
  @IsOptional()
  metricNames?: string;

  @IsDateString()
  @IsOptional()
  start?: string;

  @IsDateString()
  @IsOptional()
  end?: string;

  @IsEnum(['1m', '1h', '1d'])
  @IsOptional()
  step?: '1m' | '1h' | '1d';

  @IsString()
  @IsOptional()
  source?: string;
}
