import {
  Controller,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from "@nestjs/swagger";
import {
  AddWidgetCommand,
  UpdateWidgetCommand,
  RemoveWidgetCommand,
} from "../../application";
import { WidgetConfigProps } from "../../domain";
import { WidgetConfigDto } from "../dto";
import { CurrentUser } from "../../../auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "../../../auth/interfaces/jwt-payload.interface";
import { UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";

// Widget-specific DTOs
class AddWidgetRequestDto extends WidgetConfigDto {}

class UpdateWidgetRequestDto {
  title?: string;
  description?: string;
  position?: { x: number; y: number; w: number; h: number };
  queries?: {
    dataSource: string;
    query: string;
    legendFormat?: string;
    refId: string;
    variables?: Record<string, string>;
  }[];
  visualization?: {
    colors?: string[];
    thresholds?: { value: number; color: string; label?: string }[];
    legend?: { show: boolean; position: string };
    axes?: {
      x: { show: boolean };
      y: { show: boolean; min?: number; max?: number };
    };
    unit?: string;
    decimals?: number;
  };
  options?: Record<string, unknown>;
}

class WidgetCommandResponseDto {
  dashboardId: string;
  widgetId: string;
  version: number;
  updatedAt: Date;
}

@ApiTags("Dashboard Widgets")
@ApiBearerAuth()
@Controller("dashboards/:dashboardId/widgets")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WidgetController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Add widget to dashboard" })
  @ApiParam({ name: "dashboardId", description: "Dashboard ID" })
  @ApiResponse({
    status: 201,
    description: "Widget added",
    type: WidgetCommandResponseDto,
  })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async addWidget(
    @Param("dashboardId", ParseUUIDPipe) dashboardId: string,
    @Body() dto: AddWidgetRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<WidgetCommandResponseDto> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new AddWidgetCommand(
      dashboardId,
      organizationId,
      dto as unknown as WidgetConfigProps,
      userId,
    );

    return this.commandBus.execute(command);
  }

  @Put(":widgetId")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Update widget in dashboard" })
  @ApiParam({ name: "dashboardId", description: "Dashboard ID" })
  @ApiParam({ name: "widgetId", description: "Widget ID" })
  @ApiResponse({
    status: 200,
    description: "Widget updated",
    type: WidgetCommandResponseDto,
  })
  @ApiResponse({ status: 404, description: "Dashboard or widget not found" })
  async updateWidget(
    @Param("dashboardId", ParseUUIDPipe) dashboardId: string,
    @Param("widgetId") widgetId: string,
    @Body() dto: UpdateWidgetRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<WidgetCommandResponseDto> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new UpdateWidgetCommand(
      dashboardId,
      widgetId,
      organizationId,
      dto as unknown as Partial<WidgetConfigProps>,
      userId,
    );

    return this.commandBus.execute(command);
  }

  @Delete(":widgetId")
  @RequirePermissions("dashboard:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Remove widget from dashboard" })
  @ApiParam({ name: "dashboardId", description: "Dashboard ID" })
  @ApiParam({ name: "widgetId", description: "Widget ID" })
  @ApiResponse({ status: 204, description: "Widget removed" })
  @ApiResponse({ status: 404, description: "Dashboard or widget not found" })
  async removeWidget(
    @Param("dashboardId", ParseUUIDPipe) dashboardId: string,
    @Param("widgetId") widgetId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new RemoveWidgetCommand(
      dashboardId,
      widgetId,
      organizationId,
      userId,
    );

    await this.commandBus.execute(command);
  }
}
