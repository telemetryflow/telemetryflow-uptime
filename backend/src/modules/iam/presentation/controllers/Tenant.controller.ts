import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Request,
  HttpCode,
  HttpStatus,
  NotFoundException,
  UseGuards,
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
import { IamCreateTenantDto, IamUpdateTenantDto } from "../dto/Tenant.dto";
import { CreateTenantCommand } from "../../application/commands/CreateTenant.command";
import { UpdateTenantCommand } from "../../application/commands/UpdateTenant.command";
import { DeleteTenantCommand } from "../../application/commands/DeleteTenant.command";
import { GetTenantQuery } from "../../application/queries/GetTenant.query";
import { ListTenantsQuery } from "../../application/queries/ListTenants.query";
import { GetWorkspaceQuery } from "../../application/queries/GetWorkspace.query";
import { ListWorkspacesQuery } from "../../application/queries/ListWorkspaces.query";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";

@ApiTags("iam-tenants")
@ApiBearerAuth('JWT')
@Controller("iam/tenants")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TenantController {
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

  /** The owning org of a workspace, or undefined if it does not exist. */
  private async workspaceOrg(workspaceId: string): Promise<string | undefined> {
    const ws = await this.queryBus.execute(new GetWorkspaceQuery(workspaceId));
    return ws?.organizationId;
  }

  /**
   * IDOR guard: a tenant carries no organizationId, so resolve its owning org
   * through its workspace and verify it matches the caller's org (platform
   * admins bypass). Loads and returns the tenant. Reuses NotFoundException so
   * cross-org probes cannot distinguish "exists elsewhere" from "absent".
   */
  private async loadTenantInScope(id: string, req: any): Promise<any> {
    const tenant = await this.queryBus.execute(new GetTenantQuery(id));
    if (!tenant) {
      throw new NotFoundException("Tenant not found");
    }
    if (!this.isPlatformAdmin(req)) {
      const org = await this.workspaceOrg(tenant.workspaceId);
      if (!org || org !== req.user?.organizationId) {
        throw new NotFoundException("Tenant not found");
      }
    }
    return tenant;
  }

  @Post()
  @RequirePermissions("tenant:write")
  @ApiOperation({
    summary: "Create tenant",
    description: "Create a new tenant within a workspace",
  })
  @ApiBody({ type: IamCreateTenantDto })
  @ApiResponse({ status: 201, description: "Tenant created successfully" })
  @ApiResponse({ status: 409, description: "Tenant code already exists" })
  async create(@Request() req: any, @Body() dto: IamCreateTenantDto) {
    // IDOR guard: the parent workspace must belong to the caller's org before a
    // tenant may be created inside it (platform admins bypass).
    if (!this.isPlatformAdmin(req)) {
      const org = await this.workspaceOrg(dto.workspaceId);
      if (!org || org !== req.user?.organizationId) {
        throw new NotFoundException(
          `Workspace with ID ${dto.workspaceId} not found`,
        );
      }
    }
    const command = new CreateTenantCommand(
      dto.name,
      dto.code,
      dto.workspaceId,
      dto.domain,
    );
    const id = await this.commandBus.execute(command);
    return { id };
  }

  @Get()
  @RequirePermissions("tenant:read")
  @ApiOperation({
    summary: "List tenants",
    description: "Get all tenants, optionally filtered by workspace",
  })
  @ApiQuery({
    name: "workspaceId",
    required: false,
    description: "Filter by workspace ID",
  })
  @ApiResponse({ status: 200, description: "List of tenants" })
  async list(@Request() req: any, @Query("workspaceId") workspaceId?: string) {
    // Platform admins may enumerate across all organizations.
    if (this.isPlatformAdmin(req)) {
      return this.queryBus.execute(new ListTenantsQuery(workspaceId));
    }

    // Org-scoped callers: tenants carry no organizationId, so resolve the set of
    // workspaces owned by the caller's org and filter tenants against it.
    if (!req.user?.organizationId) return [];
    const orgWorkspaces: any[] = await this.queryBus.execute(
      new ListWorkspacesQuery(req.user.organizationId),
    );
    const allowedWorkspaceIds = new Set(
      (orgWorkspaces ?? []).map((ws) => ws.id),
    );
    // A workspaceId filter outside the caller's org yields nothing.
    if (workspaceId && !allowedWorkspaceIds.has(workspaceId)) {
      return [];
    }
    const tenants: any[] = await this.queryBus.execute(
      new ListTenantsQuery(workspaceId),
    );
    return workspaceId
      ? tenants
      : (tenants ?? []).filter((t) => allowedWorkspaceIds.has(t.workspaceId));
  }

  @Get(":id")
  @RequirePermissions("tenant:read")
  @ApiOperation({ summary: "Get tenant", description: "Get tenant by ID" })
  @ApiParam({ name: "id", description: "Tenant ID" })
  @ApiResponse({ status: 200, description: "Tenant details" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async get(@Request() req: any, @Param("id") id: string) {
    return this.loadTenantInScope(id, req);
  }

  @Patch(":id")
  @RequirePermissions("tenant:write")
  @ApiOperation({
    summary: "Update tenant",
    description: "Update tenant details",
  })
  @ApiParam({ name: "id", description: "Tenant ID" })
  @ApiBody({ type: IamUpdateTenantDto })
  @ApiResponse({ status: 200, description: "Tenant updated successfully" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: IamUpdateTenantDto,
  ) {
    await this.loadTenantInScope(id, req);
    const command = new UpdateTenantCommand(id, dto.name, dto.domain);
    await this.commandBus.execute(command);
    return { message: "Tenant updated successfully" };
  }

  @Delete(":id")
  @RequirePermissions("tenant:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete tenant", description: "Soft delete tenant" })
  @ApiParam({ name: "id", description: "Tenant ID" })
  @ApiResponse({ status: 204, description: "Tenant deleted successfully" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async delete(@Request() req: any, @Param("id") id: string) {
    await this.loadTenantInScope(id, req);
    const command = new DeleteTenantCommand(id);
    await this.commandBus.execute(command);
  }
}
