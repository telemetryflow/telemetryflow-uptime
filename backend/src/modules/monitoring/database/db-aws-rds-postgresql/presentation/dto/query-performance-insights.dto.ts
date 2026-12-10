import {
  IsString,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class QueryPerformanceInsightsDto {
  @IsDateString()
  @IsOptional()
  start?: string;

  @IsDateString()
  @IsOptional()
  end?: string;

  @IsString()
  @IsOptional()
  dimensionGroup?: string;
}
