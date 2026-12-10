import { IsString, IsNotEmpty, IsEnum, IsArray, IsOptional, IsObject, ValidateNested, IsBoolean, IsInt, Min, Max, IsEmail, ArrayMaxSize, IsIn, MaxLength, Matches } from 'class-validator';
import { Type } from 'class-transformer';

const REPORT_TYPES = [
  'utilization',
  'reliability',
  'alerting',
  'uptime',
  'user_management',
  'observability',
  'executive',
  'comprehensive',
] as const;

class SectionConfigDto {
  @IsString()
  @MaxLength(128)
  type: string;

  @IsBoolean()
  enabled: boolean;

  @IsString()
  @MaxLength(255)
  title: string;
}

class ScheduleConfigDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(28)
  dayOfMonth?: number;

  @IsInt()
  @Min(0)
  @Max(23)
  hour: number;

  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_\-+/]+$/)
  timezone: string;
}

export class CreateReportDefinitionRequestDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(REPORT_TYPES)
  type: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SectionConfigDto)
  sections: SectionConfigDto[];

  @IsString()
  @IsNotEmpty()
  schedule: string;

  @IsObject()
  @ValidateNested()
  @Type(() => ScheduleConfigDto)
  scheduleConfig: ScheduleConfigDto;

  @IsOptional()
  @IsString()
  format?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsEmail({}, { each: true })
  recipients?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  notificationChannelIds?: string[];

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  workspaceId?: string;
}
