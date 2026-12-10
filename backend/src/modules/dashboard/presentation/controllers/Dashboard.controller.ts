import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  Res,
  Header,
  UseGuards,
  UnauthorizedException,
} from "@nestjs/common";
import { Response } from "express";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiQuery,
} from "@nestjs/swagger";
import {
  CreateDashboardCommand,
  UpdateDashboardCommand,
  DeleteDashboardCommand,
  CloneDashboardCommand,
  ShareDashboardCommand,
  ToggleFavoriteDashboardCommand,
  GetDashboardQuery,
  ListDashboardsQuery,
} from "../../application";
import { WidgetConfigProps, DashboardVariableProps } from "../../domain";
import {
  DashboardImportExportService,
  DashboardImportResult,
} from "../../application/services/DashboardImportExport.service";
import { DashboardExportFormat } from "../../application/templates/base.template";
import {
  CreateDashboardRequestDto,
  UpdateDashboardRequestDto,
  CloneDashboardRequestDto,
  ShareDashboardRequestDto,
  ListDashboardsQueryDto,
  DashboardResponseDto,
  ListDashboardsResponseDto,
  CreateDashboardResponseDto,
  ShareDashboardResponseDto,
  ToggleFavoriteResponseDto,
} from "../dto";
import { CurrentUser } from "../../../auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "../../../auth/interfaces/jwt-payload.interface";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";

@ApiTags("Dashboards")
@ApiBearerAuth()
@Controller("dashboards")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DashboardController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly importExportService: DashboardImportExportService,
  ) {}

  @Post()
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Create a new dashboard" })
  @ApiResponse({
    status: 201,
    description: "Dashboard created",
    type: CreateDashboardResponseDto,
  })
  @ApiResponse({ status: 400, description: "Invalid request" })
  @ApiResponse({ status: 409, description: "Dashboard name already exists" })
  async create(
    @Body() dto: CreateDashboardRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CreateDashboardResponseDto> {
    const userId = user?.userId;
    const organizationId = user?.organizationId;

    if (!userId || !organizationId) {
      throw new UnauthorizedException("User authentication and organization required");
    }

    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(this.queryBus, dto.workspaceId, organizationId);

    const command = new CreateDashboardCommand(
      organizationId,
      dto.name,
      userId,
      dto.description,
      dto.workspaceId,
      dto.layout,
      dto.widgets as unknown as WidgetConfigProps[],
      dto.variables as unknown as DashboardVariableProps[],
      dto.timeRange,
      dto.refreshInterval,
      dto.tags,
      dto.isPublic,
    );

    return this.commandBus.execute(command);
  }

  @Get()
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "List dashboards" })
  @ApiResponse({
    status: 200,
    description: "Dashboards list",
    type: ListDashboardsResponseDto,
  })
  async list(
    @Query() query: ListDashboardsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ListDashboardsResponseDto> {
    const organizationId = user.organizationId;

    const listQuery = new ListDashboardsQuery(
      organizationId,
      query.page || 1,
      query.pageSize || 20,
      query.tags,
      query.isPublic,
      query.isFavorite,
      query.search,
    );

    return this.queryBus.execute(listQuery);
  }

  @Get(":id")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Get dashboard by ID" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({
    status: 200,
    description: "Dashboard details",
    type: DashboardResponseDto,
  })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async getById(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DashboardResponseDto> {
    const organizationId = user.organizationId;

    const query = new GetDashboardQuery(id, organizationId);
    return this.queryBus.execute(query);
  }

  @Put(":id")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Update dashboard" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({ status: 200, description: "Dashboard updated" })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  @ApiResponse({ status: 409, description: "Dashboard name already exists" })
  async update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateDashboardRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ id: string; version: number; updatedAt: Date }> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new UpdateDashboardCommand(
      id,
      organizationId,
      userId,
      dto.name,
      dto.description,
      dto.layout,
      dto.widgets as unknown as WidgetConfigProps[],
      dto.variables as unknown as DashboardVariableProps[],
      dto.timeRange,
      dto.refreshInterval,
      dto.tags,
    );

    return this.commandBus.execute(command);
  }

  @Delete(":id")
  @RequirePermissions("dashboard:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete dashboard" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({ status: 204, description: "Dashboard deleted" })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async delete(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new DeleteDashboardCommand(id, organizationId, userId);
    await this.commandBus.execute(command);
  }

  @Post(":id/clone")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Clone dashboard" })
  @ApiParam({ name: "id", description: "Source dashboard ID" })
  @ApiResponse({
    status: 201,
    description: "Dashboard cloned",
    type: CreateDashboardResponseDto,
  })
  @ApiResponse({ status: 404, description: "Source dashboard not found" })
  @ApiResponse({ status: 409, description: "Dashboard name already exists" })
  async clone(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CloneDashboardRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CreateDashboardResponseDto> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(this.queryBus, dto.workspaceId, organizationId);

    const command = new CloneDashboardCommand(
      id,
      organizationId,
      dto.newName,
      userId,
      dto.workspaceId,
    );

    return this.commandBus.execute(command);
  }

  @Post(":id/share")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Share or unshare dashboard" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({
    status: 200,
    description: "Sharing updated",
    type: ShareDashboardResponseDto,
  })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async share(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ShareDashboardRequestDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShareDashboardResponseDto> {
    const organizationId = user.organizationId;

    const command = new ShareDashboardCommand(
      id,
      organizationId,
      dto.makePublic,
    );
    return this.commandBus.execute(command);
  }

  @Post(":id/favorite")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Toggle dashboard favorite status" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({
    status: 200,
    description: "Favorite status toggled",
    type: ToggleFavoriteResponseDto,
  })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async toggleFavorite(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ToggleFavoriteResponseDto> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    const command = new ToggleFavoriteDashboardCommand(
      id,
      organizationId,
      userId,
    );
    return this.commandBus.execute(command);
  }

  // ========================
  // Import/Export Endpoints
  // ========================

  @Post(":id/export-token")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Generate export token for dashboard" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({ status: 201, description: "Export token generated" })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async generateExportToken(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{
    exportToken: string;
    dashboardId: string;
    downloadUrl: string;
  }> {
    const organizationId = user.organizationId;

    const result = await this.importExportService.generateExportToken(
      id,
      organizationId,
    );

    return {
      ...result,
      downloadUrl: `/dashboards/export/${result.exportToken}`,
    };
  }

  @Post(":id/export-token/regenerate")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Regenerate export token (invalidates old token)" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiResponse({ status: 200, description: "Export token regenerated" })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async regenerateExportToken(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{
    exportToken: string;
    dashboardId: string;
    downloadUrl: string;
  }> {
    const organizationId = user.organizationId;

    const result = await this.importExportService.regenerateExportToken(
      id,
      organizationId,
    );

    return {
      ...result,
      downloadUrl: `/dashboards/export/${result.exportToken}`,
    };
  }

  @Get(":id/export")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Export dashboard to JSON (authenticated)" })
  @ApiParam({ name: "id", description: "Dashboard ID" })
  @ApiQuery({ name: "includeMetadata", required: false, type: Boolean })
  @ApiResponse({ status: 200, description: "Dashboard exported successfully" })
  @ApiResponse({ status: 404, description: "Dashboard not found" })
  async exportDashboard(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query("includeMetadata") includeMetadata?: boolean,
  ): Promise<DashboardExportFormat> {
    const organizationId = user.organizationId;

    return this.importExportService.exportDashboard(id, organizationId, {
      includeMetadata: includeMetadata === true,
    });
  }

  @Get("export/:token")
  @ApiOperation({
    summary: "Download dashboard by export token (public, no auth required)",
  })
  @ApiParam({ name: "token", description: "Export token (unique code)" })
  @ApiResponse({ status: 200, description: "Dashboard JSON data" })
  @ApiResponse({ status: 404, description: "Invalid or expired token" })
  async exportByToken(
    @Param("token") token: string,
  ): Promise<DashboardExportFormat> {
    return this.importExportService.exportByToken(token);
  }

  @Get("export/:token/download")
  @ApiOperation({
    summary: "Download dashboard as JSON file by export token (public)",
  })
  @ApiParam({ name: "token", description: "Export token (unique code)" })
  @ApiResponse({ status: 200, description: "Dashboard JSON file" })
  @ApiResponse({ status: 404, description: "Invalid or expired token" })
  @Header("Content-Type", "application/json")
  async downloadByToken(
    @Param("token") token: string,
    @Res() res: Response,
  ): Promise<void> {
    const exportData = await this.importExportService.exportByToken(token);

    const filename = `${exportData.dashboard.name.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-${Date.now()}.json`;

    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.json(exportData);
  }

  @Post("import")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Import dashboard from JSON" })
  @ApiBody({ description: "Dashboard export JSON data" })
  @ApiQuery({
    name: "overrideName",
    required: false,
    description: "Override dashboard name",
  })
  @ApiResponse({ status: 201, description: "Dashboard imported successfully" })
  @ApiResponse({ status: 400, description: "Invalid import data" })
  async importDashboard(
    @Body() data: DashboardExportFormat,
    @CurrentUser() user: AuthenticatedUser,
    @Query("overrideName") overrideName?: string,
  ): Promise<DashboardImportResult> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    return this.importExportService.importDashboard(data, {
      organizationId,
      createdBy: userId,
      overrideName,
    });
  }

  @Post("import/batch")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Import multiple dashboards from JSON array" })
  @ApiBody({ description: "Array of dashboard export JSON data" })
  @ApiResponse({ status: 201, description: "Dashboards imported" })
  @ApiResponse({ status: 400, description: "Invalid import data" })
  async importDashboards(
    @Body() data: DashboardExportFormat[],
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DashboardImportResult[]> {
    const userId = user.userId;
    const organizationId = user.organizationId;

    return this.importExportService.importDashboards(data, {
      organizationId,
      createdBy: userId,
    });
  }

  @Get("import/sample")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Get sample import format" })
  @ApiResponse({
    status: 200,
    description: "Sample export format for reference",
  })
  getSampleImportFormat(): DashboardExportFormat {
    return this.importExportService.getSampleExportFormat();
  }
}
