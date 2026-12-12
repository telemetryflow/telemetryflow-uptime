import {
  Controller,
  Post,
  Get,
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
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { CreateRoleCommand } from "../../application/commands/CreateRole.command";
import { UpdateRoleCommand } from "../../application/commands/UpdateRole.command";
import { DeleteRoleCommand } from "../../application/commands/DeleteRole.command";
import { AssignPermissionCommand } from "../../application/commands/AssignPermission.command";
import { RemovePermissionCommand } from "../../application/commands/RemovePermission.command";
import { GetRoleQuery } from "../../application/queries/GetRole.query";
import { ListRolesQuery } from "../../application/queries/ListRoles.query";
import { GetRoleUsersQuery } from "../../application/queries/GetRoleUsers.query";
import { GetTenantQuery } from "../../application/queries/GetTenant.query";
import { GetWorkspaceQuery } from "../../application/queries/GetWorkspace.query";
import { ListWorkspacesQuery } from "../../application/queries/ListWorkspaces.query";
import { ListTenantsQuery } from "../../application/queries/ListTenants.query";
import { RoleResponseDto } from "../../application/dto/RoleResponse.dto";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";
import { GetPermissionQuery } from "../../application/queries/GetPermission.query";
import { ActorContext } from "../../application/dto/ActorContext";
import {
  CreateRoleDto,
  UpdateRoleDto,
  ListRolesDto,
  AssignPermissionDto,
} from "../dto/Role.dto";

@ApiTags("iam-roles")
@ApiBearerAuth('JWT')
@Controller("roles")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RoleController {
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
   * Anti-escalation for role contents. Roles are global (the table has no
   * tenant column), so a non-platform caller may only put permissions it holds
   * into one.
   */
  private async assertHoldsPermissions(
    permissionIds: string[],
    req: any,
  ): Promise<void> {
    if (this.isPlatformAdmin(req)) return;
    const actor = ActorContext.fromRequest(req.user);
    for (const permissionId of permissionIds) {
      const permission = await this.queryBus.execute(
        new GetPermissionQuery(permissionId),
      );
      if (!permission || !actor.holdsPermission(permission.name)) {
        throw new ForbiddenException(
          "Cannot grant permissions you do not hold",
        );
      }
    }
  }

  /** The owning org of a tenant (tenant → workspace → org), or undefined. */
  private async tenantOrg(tenantId: string): Promise<string | undefined> {
    const tenant = await this.queryBus.execute(new GetTenantQuery(tenantId));
    if (!tenant?.workspaceId) return undefined;
    const ws = await this.queryBus.execute(
      new GetWorkspaceQuery(tenant.workspaceId),
    );
    return ws?.organizationId;
  }

  /** The set of tenant ids that belong to the caller's organization. */
  private async allowedTenantIds(req: any): Promise<Set<string>> {
    const orgId = req.user?.organizationId;
    if (!orgId) return new Set();
    const workspaces: any[] = await this.queryBus.execute(
      new ListWorkspacesQuery(orgId),
    );
    const ids = new Set<string>();
    for (const ws of workspaces ?? []) {
      const tenants: any[] = await this.queryBus.execute(
        new ListTenantsQuery(ws.id),
      );
      for (const t of tenants ?? []) ids.add(t.id);
    }
    return ids;
  }

  /**
   * IDOR guard: load the role and verify the caller may act on it. Roles are
   * tenant-scoped; a tenant resolves to an org. A role with NO tenant is a
   * global/system role managed only by platform admins. Reuses NotFoundException
   * so cross-org probes cannot distinguish "exists elsewhere" from "absent".
   */
  private async loadRoleInScope(id: string, req: any): Promise<RoleResponseDto> {
    const role: RoleResponseDto = await this.queryBus.execute(
      new GetRoleQuery(id),
    );
    if (!role) {
      throw new NotFoundException("Role not found");
    }
    if (this.isPlatformAdmin(req)) return role;
    // Non-platform: global/system roles (no tenant) are platform-managed.
    if (!role.tenantId) {
      throw new NotFoundException("Role not found");
    }
    const org = await this.tenantOrg(role.tenantId);
    if (!org || org !== req.user?.organizationId) {
      throw new NotFoundException("Role not found");
    }
    return role;
  }

  /**
   * Read-scope guard for the GET endpoints. Mirrors `list()` visibility: the
   * global/system role catalog (roles carry no tenant column here) is shared
   * and readable by any `roles:read` caller, so a read of a role's own
   * definition or permission set — which holds no cross-org data — is allowed.
   * This is deliberately looser than the write-oriented `loadRoleInScope`
   * (which 404s tenant-less roles for non-platform actors), because reusing
   * that write guard for reads 404s every system role and leaves the Permission
   * Matrix blank for non-platform users. Internal/management roles stay hidden
   * and tenant-scoped roles stay org-scoped.
   */
  private async loadRoleForRead(
    id: string,
    req: any,
  ): Promise<RoleResponseDto> {
    const role: RoleResponseDto = await this.queryBus.execute(
      new GetRoleQuery(id),
    );
    if (!role) {
      throw new NotFoundException("Role not found");
    }
    // Platform admins may read every role, internal ones included.
    if (this.isPlatformAdmin(req)) return role;
    // Internal/management roles are never exposed to non-platform callers.
    // Reuse NotFound so their existence cannot be probed by id.
    if (RoleHierarchy.isInternalRole(role.name)) {
      throw new NotFoundException("Role not found");
    }
    // Global/system roles (no tenant) are the shared catalog `list()` already
    // returns to every roles:read caller — readable here too.
    if (!role.tenantId) return role;
    // Tenant-scoped custom roles remain confined to the caller's organization.
    const org = await this.tenantOrg(role.tenantId);
    if (!org || org !== req.user?.organizationId) {
      throw new NotFoundException("Role not found");
    }
    return role;
  }

  @Post()
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Create role" })
  @ApiBody({ type: CreateRoleDto })
  @ApiResponse({ status: 201, type: RoleResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async create(
    @Request() req: any,
    @Body() dto: CreateRoleDto,
  ): Promise<RoleResponseDto> {
    // IDOR guard: a non-platform caller may only create a role inside a tenant
    // of its own org. A tenant-less (global/system) role is platform-only.
    if (!this.isPlatformAdmin(req)) {
      if (!dto.tenantId) {
        throw new NotFoundException("Tenant not found");
      }
      const org = await this.tenantOrg(dto.tenantId);
      if (!org || org !== req.user?.organizationId) {
        throw new NotFoundException(`Tenant with ID ${dto.tenantId} not found`);
      }
    }
    await this.assertHoldsPermissions(dto.permissionIds ?? [], req);
    const command = new CreateRoleCommand(
      dto.name,
      dto.description,
      dto.permissionIds || [],
      dto.tenantId,
    );
    return await this.commandBus.execute(command);
  }

  @Get()
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "List roles" })
  @ApiQuery({ name: "tenantId", required: false })
  @ApiQuery({ name: "includeSystem", required: false, type: Boolean })
  @ApiResponse({ status: 200, type: [RoleResponseDto] })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async list(
    @Request() req: any,
    @Query() query: ListRolesDto,
  ): Promise<RoleResponseDto[]> {
    // Platform admins may enumerate every tenant's roles.
    if (this.isPlatformAdmin(req)) {
      return await this.queryBus.execute(
        new ListRolesQuery(query.tenantId, query.includeSystem),
      );
    }

    const allowed = await this.allowedTenantIds(req);
    // A tenantId filter outside the caller's org yields nothing.
    if (query.tenantId && !allowed.has(query.tenantId)) {
      return [];
    }
    if (query.tenantId) {
      return await this.queryBus.execute(
        new ListRolesQuery(query.tenantId, query.includeSystem),
      );
    }
    // No tenant filter: return the global/system role catalog (no tenant) plus
    // only the custom roles belonging to the caller's org tenants.
    const roles: RoleResponseDto[] = await this.queryBus.execute(
      new ListRolesQuery(undefined, query.includeSystem),
    );
    return (roles ?? []).filter(
      (r) => !r.tenantId || allowed.has(r.tenantId),
    );
  }

  @Get(":id")
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "Get role by ID" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiResponse({ status: 200, type: RoleResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Role not found" })
  async getById(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<RoleResponseDto> {
    return this.loadRoleForRead(id, req);
  }

  @Patch(":id")
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Update role" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiBody({ type: UpdateRoleDto })
  @ApiResponse({ status: 200, type: RoleResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateRoleDto,
  ): Promise<RoleResponseDto> {
    await this.loadRoleInScope(id, req);
    const command = new UpdateRoleCommand(id, dto.name, dto.description);
    return await this.commandBus.execute(command);
  }

  @Delete(":id")
  @RequirePermissions("roles:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete role" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async delete(@Request() req: any, @Param("id") id: string): Promise<void> {
    await this.loadRoleInScope(id, req);
    const command = new DeleteRoleCommand(id);
    await this.commandBus.execute(command);
  }

  @Get(":id/permissions")
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "Get role permissions" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiResponse({ status: 200, description: "List of permissions for the role" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getPermissions(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<any[]> {
    const role = await this.loadRoleForRead(id, req);
    return role.permissions || [];
  }

  @Post(":id/permissions")
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Assign permission to role" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiResponse({ status: 200, type: RoleResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async assignPermission(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: AssignPermissionDto,
  ): Promise<RoleResponseDto> {
    await this.loadRoleInScope(id, req);
    await this.assertHoldsPermissions([dto.permissionId], req);
    const command = new AssignPermissionCommand(id, dto.permissionId);
    return await this.commandBus.execute(command);
  }

  @Delete(":id/permissions/:permissionId")
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Remove permission from role" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiParam({ name: "permissionId", description: "Permission UUID" })
  @ApiResponse({ status: 200, type: RoleResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async removePermission(
    @Request() req: any,
    @Param("id") id: string,
    @Param("permissionId") permissionId: string,
  ): Promise<RoleResponseDto> {
    await this.loadRoleInScope(id, req);
    const command = new RemovePermissionCommand(id, permissionId);
    return await this.commandBus.execute(command);
  }

  @Get(":id/users")
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "Get users with this role" })
  @ApiParam({ name: "id", description: "Role UUID" })
  @ApiResponse({ status: 200, type: [String] })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getRoleUsers(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<string[]> {
    await this.loadRoleInScope(id, req);
    const query = new GetRoleUsersQuery(id);
    return await this.queryBus.execute(query);
  }
}
