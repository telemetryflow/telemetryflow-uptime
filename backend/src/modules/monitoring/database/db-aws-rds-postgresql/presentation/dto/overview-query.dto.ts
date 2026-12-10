import {
  IsDateString,
  IsOptional,
} from 'class-validator';

export class OverviewQueryDto {
  @IsDateString()
  @IsOptional()
  start?: string;

  @IsDateString()
  @IsOptional()
  end?: string;
}
