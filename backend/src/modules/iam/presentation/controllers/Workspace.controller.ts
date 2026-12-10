import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import {
  IamCreateWorkspaceDto,
  IamUpdateWorkspaceDto,
} from "../dto/Workspace.dto";
import { CreateWorkspaceCommand } from "../../application/commands/CreateWorkspace.command";
import { UpdateWorkspaceCommand } from "../../application/commands/UpdateWorkspace.command";
import { DeleteWorkspaceCommand } from "../../application/commands/DeleteWorkspace.command";
import { GetWorkspaceQuery } from "../../application/queries/GetWorkspace.query";
import { ListWorkspacesQuery } from "../../application/queries/ListWorkspaces.query";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";

@ApiTags("iam-workspaces")
@ApiBearerAuth('JWT')
@Controller("iam/workspaces")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class WorkspaceController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /** Platform admins (Super Administrator / Super Human) bypass org scoping. */
  private isPlatformAdmin(req: any): boolean {
    return RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
  }

  /**
   * IDOR guard: load the workspace and verify it belongs to the caller's org
   * (platform admins bypass). Reuses NotFoundException so cross-org probes
   * cannot distinguish "exists in another org" from "does not exist".
   * Returns the loaded workspace so callers avoid a second fetch.
   */
  private async loadWorkspaceInScope(id: string, req: any): Promise<any> {
    const workspace = await this.queryBus.execute(new GetWorkspaceQuery(id));
    if (!workspace) {
      throw new NotFoundException("Workspace not found");
    }
    if (
      !this.isPlatformAdmin(req) &&
      workspace.organizationId !== req.user?.organizationId
    ) {
      throw new NotFoundException("Workspace not found");
    }
    return workspace;
  }

  @Post()
  @RequirePermissions("workspace:write")
  @ApiOperation({
    summary: "Create workspace",
    description: "Create a new workspace within an organization",
  })
  @ApiBody({ type: IamCreateWorkspaceDto })
  @ApiResponse({ status: 201, description: "Workspace created successfully" })
  @ApiResponse({ status: 409, description: "Workspace code already exists" })
  async create(@Request() req: any, @Body() dto: IamCreateWorkspaceDto) {
    // IDOR guard: a non-platform caller may only create a workspace inside its
    // own organization — the body-supplied organizationId must match the JWT.
    if (
      !this.isPlatformAdmin(req) &&
      dto.organizationId !== req.user?.organizationId
    ) {
      throw new ForbiddenException(
        "Cannot create a workspace in another organization",
      );
    }
    const command = new CreateWorkspaceCommand(
      dto.name,
      dto.code,
      dto.organizationId,
      dto.description,
      dto.datasourceConfig,
    );
    const id = await this.commandBus.execute(command);
    return { id };
  }

  @Get()
  @RequirePermissions("workspace:read")
  @ApiOperation({
    summary: "List workspaces",
    description: "Get all workspaces, optionally filtered by organization",
  })
  @ApiQuery({
    name: "organizationId",
    required: false,
    description: "Filter by organization ID",
  })
  @ApiResponse({ status: 200, description: "List of workspaces" })
  async list(
    @Request() req: any,
    @Query("organizationId") organizationId?: string,
  ) {
    // Non-platform callers are pinned to their own organization regardless of
    // the query param; platform admins may filter by any org (or list all).
    const isPlatform = this.isPlatformAdmin(req);
    const effectiveOrgId = isPlatform
      ? organizationId
      : (req.user?.organizationId ?? undefined);
    if (!isPlatform && !effectiveOrgId) {
      return [];
    }
    const query = new ListWorkspacesQuery(effectiveOrgId);
    return this.queryBus.execute(query);
  }

  @Get(":id")
  @RequirePermissions("workspace:read")
  @ApiOperation({
    summary: "Get workspace",
    description: "Get workspace by ID",
  })
  @ApiParam({ name: "id", description: "Workspace ID" })
  @ApiResponse({ status: 200, description: "Workspace details" })
  @ApiResponse({ status: 404, description: "Workspace not found" })
  async get(@Request() req: any, @Param("id") id: string) {
    return this.loadWorkspaceInScope(id, req);
  }

  @Patch(":id")
  @RequirePermissions("workspace:write")
  @ApiOperation({
    summary: "Update workspace",
    description: "Update workspace details",
  })
  @ApiParam({ name: "id", description: "Workspace ID" })
  @ApiBody({ type: IamUpdateWorkspaceDto })
  @ApiResponse({ status: 200, description: "Workspace updated successfully" })
  @ApiResponse({ status: 404, description: "Workspace not found" })
  async update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: IamUpdateWorkspaceDto,
  ) {
    await this.loadWorkspaceInScope(id, req);
    const command = new UpdateWorkspaceCommand(
      id,
      dto.name,
      dto.description,
      dto.datasourceConfig,
    );
    await this.commandBus.execute(command);
    return { message: "Workspace updated successfully" };
  }

  @Delete(":id")
  @RequirePermissions("workspace:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete workspace",
    description: "Soft delete workspace",
  })
  @ApiParam({ name: "id", description: "Workspace ID" })
  @ApiResponse({ status: 204, description: "Workspace deleted successfully" })
  @ApiResponse({ status: 404, description: "Workspace not found" })
  async delete(@Request() req: any, @Param("id") id: string) {
    await this.loadWorkspaceInScope(id, req);
    const command = new DeleteWorkspaceCommand(id);
    await this.commandBus.execute(command);
  }
}
