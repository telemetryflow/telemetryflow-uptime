import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  DashboardLayoutType,
  WidgetType,
  VariableType,
} from "../../domain/value-objects";

// Widget Response DTOs
export class WidgetPositionResponseDto {
  @ApiProperty() x: number;
  @ApiProperty() y: number;
  @ApiProperty() w: number;
  @ApiProperty() h: number;
}

export class WidgetQueryResponseDto {
  @ApiProperty() dataSource: string;
  @ApiProperty() query: string;
  @ApiPropertyOptional() legendFormat?: string;
  @ApiProperty() refId: string;
  @ApiPropertyOptional() variables?: Record<string, string>;
}

export class VisualizationConfigResponseDto {
  @ApiPropertyOptional() colors?: string[];
  @ApiPropertyOptional() thresholds?: {
    value: number;
    color: string;
    label?: string;
  }[];
  @ApiPropertyOptional() legend?: { show: boolean; position: string };
  @ApiPropertyOptional() axes?: {
    x: { show: boolean };
    y: { show: boolean; min?: number; max?: number };
  };
  @ApiPropertyOptional() unit?: string;
  @ApiPropertyOptional() decimals?: number;
}

export class WidgetConfigResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() title: string;
  @ApiPropertyOptional() description?: string;
  @ApiProperty({ enum: WidgetType }) type: WidgetType;
  @ApiProperty({ type: WidgetPositionResponseDto })
  position: WidgetPositionResponseDto;
  @ApiPropertyOptional({ type: [WidgetQueryResponseDto] })
  queries?: WidgetQueryResponseDto[];
  @ApiPropertyOptional({ type: VisualizationConfigResponseDto })
  visualization?: VisualizationConfigResponseDto;
  @ApiPropertyOptional() options?: Record<string, unknown>;
}

// Variable Response DTO
export class DashboardVariableResponseDto {
  @ApiProperty() name: string;
  @ApiProperty({ enum: VariableType }) type: VariableType;
  @ApiPropertyOptional() label?: string;
  @ApiPropertyOptional() defaultValue?: string;
  @ApiPropertyOptional() currentValue?: string;
  @ApiPropertyOptional() query?: string;
  @ApiPropertyOptional() dataSource?: string;
  @ApiPropertyOptional() options?: string[];
  @ApiPropertyOptional() multi?: boolean;
  @ApiPropertyOptional() includeAll?: boolean;
  @ApiPropertyOptional() hide?: boolean;
}

// Layout Response DTO
export class DashboardLayoutResponseDto {
  @ApiProperty({ enum: DashboardLayoutType }) type: DashboardLayoutType;
  @ApiPropertyOptional() columns?: number;
}

// Time Range Response DTO
export class TimeRangeResponseDto {
  @ApiProperty() from: string;
  @ApiProperty() to: string;
}

// Dashboard Response DTO
export class DashboardResponseDto {
  @ApiProperty({ description: "Dashboard ID" })
  id: string;

  @ApiProperty({ description: "Organization ID" })
  organizationId: string;

  @ApiPropertyOptional({ description: "Workspace ID" })
  workspaceId?: string;

  @ApiProperty({ description: "Dashboard name" })
  name: string;

  @ApiPropertyOptional({ description: "Dashboard description" })
  description?: string;

  @ApiProperty({
    description: "Layout configuration",
    type: DashboardLayoutResponseDto,
  })
  layout: DashboardLayoutResponseDto;

  @ApiProperty({ description: "Widgets", type: [WidgetConfigResponseDto] })
  widgets: WidgetConfigResponseDto[];

  @ApiProperty({
    description: "Variables",
    type: [DashboardVariableResponseDto],
  })
  variables: DashboardVariableResponseDto[];

  @ApiProperty({
    description: "Default time range",
    type: TimeRangeResponseDto,
  })
  timeRange: TimeRangeResponseDto;

  @ApiProperty({ description: "Refresh interval in seconds" })
  refreshInterval: number;

  @ApiProperty({ description: "Tags", type: [String] })
  tags: string[];

  @ApiProperty({ description: "Is publicly accessible" })
  isPublic: boolean;

  @ApiPropertyOptional({ description: "Public share token" })
  publicToken?: string;

  @ApiProperty({ description: "Is favorited" })
  isFavorite: boolean;

  @ApiProperty({ description: "Dashboard version" })
  version: number;

  @ApiProperty({ description: "Created by user ID" })
  createdBy: string;

  @ApiProperty({ description: "Creation timestamp" })
  createdAt: Date;

  @ApiProperty({ description: "Last update timestamp" })
  updatedAt: Date;
}

// Dashboard List Item Response DTO
export class DashboardListItemResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() organizationId: string;
  @ApiPropertyOptional() workspaceId?: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional() description?: string;
  @ApiProperty({ type: DashboardLayoutResponseDto })
  layout: DashboardLayoutResponseDto;
  @ApiProperty() widgetCount: number;
  @ApiProperty({ type: TimeRangeResponseDto }) timeRange: TimeRangeResponseDto;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty() isPublic: boolean;
  @ApiProperty() isFavorite: boolean;
  @ApiProperty() version: number;
  @ApiProperty() createdBy: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

// List Dashboards Response DTO
export class ListDashboardsResponseDto {
  @ApiProperty({
    description: "Dashboards",
    type: [DashboardListItemResponseDto],
  })
  items: DashboardListItemResponseDto[];

  @ApiProperty({ description: "Total count" })
  total: number;

  @ApiProperty({ description: "Current page" })
  page: number;

  @ApiProperty({ description: "Items per page" })
  pageSize: number;

  @ApiProperty({ description: "Total pages" })
  totalPages: number;
}

// Create Dashboard Response DTO
export class CreateDashboardResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() organizationId: string;
  @ApiPropertyOptional() workspaceId?: string;
  @ApiProperty() createdAt: Date;
}

// Share Dashboard Response DTO
export class ShareDashboardResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() isPublic: boolean;
  @ApiPropertyOptional() publicToken?: string;
}

// Toggle Favorite Response DTO
export class ToggleFavoriteResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() isFavorite: boolean;
}
