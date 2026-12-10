import {
  IsString,
  IsOptional,
  IsArray,
  IsEnum,
  IsObject,
  IsBoolean,
  IsUUID,
  IsNumber,
  MaxLength,
  Min,
  Max,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  DashboardLayoutType,
  WidgetType,
  VariableType,
} from "../../domain/value-objects";

// Widget DTOs
export class WidgetPositionDto {
  @ApiProperty({ description: "X position (column)" })
  @IsNumber()
  @Min(0)
  x: number;

  @ApiProperty({ description: "Y position (row)" })
  @IsNumber()
  @Min(0)
  y: number;

  @ApiProperty({ description: "Width in grid units" })
  @IsNumber()
  @Min(1)
  w: number;

  @ApiProperty({ description: "Height in grid units" })
  @IsNumber()
  @Min(1)
  h: number;
}

export class WidgetQueryDto {
  @ApiProperty({ description: "Data source ID" })
  @IsString()
  dataSource: string;

  @ApiProperty({ description: "Query expression (PromQL, SQL, etc.)" })
  @IsString()
  query: string;

  @ApiPropertyOptional({ description: "Legend format template" })
  @IsOptional()
  @IsString()
  legendFormat?: string;

  @ApiProperty({ description: "Unique reference ID for the query" })
  @IsString()
  refId: string;

  @ApiPropertyOptional({
    description: "Variables used in the query",
    type: "object",
    additionalProperties: { type: "string" },
  })
  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;
}

export class VisualizationConfigDto {
  @ApiPropertyOptional({ description: "Color palette or specific colors" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  colors?: string[];

  @ApiPropertyOptional({
    description: "Threshold configurations",
    type: "array",
  })
  @IsOptional()
  @IsArray()
  thresholds?: { value: number; color: string; label?: string }[];

  @ApiPropertyOptional({ description: "Legend configuration" })
  @IsOptional()
  @IsObject()
  legend?: { show: boolean; position: string };

  @ApiPropertyOptional({ description: "Axis configuration" })
  @IsOptional()
  @IsObject()
  axes?: {
    x: { show: boolean };
    y: { show: boolean; min?: number; max?: number };
  };

  @ApiPropertyOptional({ description: "Unit for display" })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ description: "Decimal places for numbers" })
  @IsOptional()
  @IsNumber()
  decimals?: number;
}

export class WidgetConfigDto {
  @ApiProperty({ description: "Unique widget ID" })
  @IsString()
  id: string;

  @ApiProperty({ description: "Widget title" })
  @IsString()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ description: "Widget description" })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: "Widget type", enum: WidgetType })
  @IsEnum(WidgetType)
  type: WidgetType;

  @ApiProperty({
    description: "Widget position and size",
    type: WidgetPositionDto,
  })
  @ValidateNested()
  @Type(() => WidgetPositionDto)
  position: WidgetPositionDto;

  @ApiPropertyOptional({
    description: "Widget queries",
    type: [WidgetQueryDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WidgetQueryDto)
  queries?: WidgetQueryDto[];

  @ApiPropertyOptional({ description: "Visualization configuration" })
  @IsOptional()
  @ValidateNested()
  @Type(() => VisualizationConfigDto)
  visualization?: VisualizationConfigDto;

  @ApiPropertyOptional({
    description: "Widget-specific options",
    type: "object",
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>;
}

// Variable DTOs
export class DashboardVariableDto {
  @ApiProperty({ description: "Variable name" })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ description: "Variable type", enum: VariableType })
  @IsEnum(VariableType)
  type: VariableType;

  @ApiPropertyOptional({ description: "Display label" })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiPropertyOptional({ description: "Default value" })
  @IsOptional()
  @IsString()
  defaultValue?: string;

  @ApiPropertyOptional({ description: "Current value" })
  @IsOptional()
  @IsString()
  currentValue?: string;

  @ApiPropertyOptional({
    description: "Query for dynamic options (for QUERY type)",
  })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({
    description: "Data source for query (for QUERY/DATASOURCE types)",
  })
  @IsOptional()
  @IsString()
  dataSource?: string;

  @ApiPropertyOptional({
    description: "Predefined options (for CUSTOM type)",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional({ description: "Allow multiple selections" })
  @IsOptional()
  @IsBoolean()
  multi?: boolean;

  @ApiPropertyOptional({ description: 'Include "All" option' })
  @IsOptional()
  @IsBoolean()
  includeAll?: boolean;

  @ApiPropertyOptional({ description: "Hide variable from UI" })
  @IsOptional()
  @IsBoolean()
  hide?: boolean;
}

// Layout DTO
export class DashboardLayoutDto {
  @ApiProperty({ description: "Layout type", enum: DashboardLayoutType })
  @IsEnum(DashboardLayoutType)
  type: DashboardLayoutType;

  @ApiPropertyOptional({ description: "Number of columns", default: 24 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(48)
  columns?: number;
}

// Time Range DTO
export class TimeRangeDto {
  @ApiProperty({
    description: 'Start time (e.g., "now-1h", ISO date)',
    example: "now-1h",
  })
  @IsString()
  from: string;

  @ApiProperty({
    description: 'End time (e.g., "now", ISO date)',
    example: "now",
  })
  @IsString()
  to: string;
}

// Create Dashboard DTO
export class CreateDashboardRequestDto {
  @ApiProperty({ description: "Dashboard name", maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ description: "Dashboard description" })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: "Workspace ID" })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @ApiPropertyOptional({
    description: "Dashboard layout",
    type: DashboardLayoutDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DashboardLayoutDto)
  layout?: DashboardLayoutDto;

  @ApiPropertyOptional({
    description: "Dashboard widgets",
    type: [WidgetConfigDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WidgetConfigDto)
  widgets?: WidgetConfigDto[];

  @ApiPropertyOptional({
    description: "Dashboard variables",
    type: [DashboardVariableDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DashboardVariableDto)
  variables?: DashboardVariableDto[];

  @ApiPropertyOptional({
    description: "Default time range",
    type: TimeRangeDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TimeRangeDto)
  timeRange?: TimeRangeDto;

  @ApiPropertyOptional({
    description: "Auto-refresh interval in seconds (0 = disabled)",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  refreshInterval?: number;

  @ApiPropertyOptional({
    description: "Tags for categorization",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: "Make dashboard publicly accessible" })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

// Update Dashboard DTO
export class UpdateDashboardRequestDto {
  @ApiPropertyOptional({ description: "Dashboard name", maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: "Dashboard description" })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: "Dashboard layout",
    type: DashboardLayoutDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DashboardLayoutDto)
  layout?: DashboardLayoutDto;

  @ApiPropertyOptional({
    description: "Dashboard widgets",
    type: [WidgetConfigDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WidgetConfigDto)
  widgets?: WidgetConfigDto[];

  @ApiPropertyOptional({
    description: "Dashboard variables",
    type: [DashboardVariableDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DashboardVariableDto)
  variables?: DashboardVariableDto[];

  @ApiPropertyOptional({
    description: "Default time range",
    type: TimeRangeDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TimeRangeDto)
  timeRange?: TimeRangeDto;

  @ApiPropertyOptional({
    description: "Auto-refresh interval in seconds (0 = disabled)",
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  refreshInterval?: number;

  @ApiPropertyOptional({
    description: "Tags for categorization",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

// Clone Dashboard DTO
export class CloneDashboardRequestDto {
  @ApiProperty({ description: "Name for the cloned dashboard" })
  @IsString()
  @MaxLength(255)
  newName: string;

  @ApiPropertyOptional({ description: "Workspace ID for the cloned dashboard" })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;
}

// Share Dashboard DTO
export class ShareDashboardRequestDto {
  @ApiProperty({ description: "Make dashboard public" })
  @IsBoolean()
  makePublic: boolean;
}

// Query params DTOs
export class ListDashboardsQueryDto {
  @ApiPropertyOptional({ description: "Page number", default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ description: "Page size", default: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number;

  @ApiPropertyOptional({ description: "Filter by tags", type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: "Filter by public status" })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isPublic?: boolean;

  @ApiPropertyOptional({ description: "Filter by favorite status" })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  isFavorite?: boolean;

  @ApiPropertyOptional({ description: "Search by name or description" })
  @IsOptional()
  @IsString()
  search?: string;
}
