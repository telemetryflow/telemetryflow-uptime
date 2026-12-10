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
  ParseUUIDPipe,
  NotFoundException,
  ConflictException,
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
import { Inject } from "@nestjs/common";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { ITenantRepository } from "../../domain/repositories/ITenantRepository";
import { IWorkspaceRepository } from "../../domain/repositories/IWorkspaceRepository";
import { Tenant } from "../../domain/aggregates/Tenant";
import { TenantId } from "../../domain/value-objects/TenantId";
import { WorkspaceId } from "../../domain/value-objects/WorkspaceId";
import { OrganizationId } from "../../domain/value-objects/OrganizationId";
import { RoleHierarchy } from "@/modules/iam/domain/services/RoleHierarchy";
import {
  CreateTenantDto,
  UpdateTenantDto,
  TenantResponseDto,
} from "../dto/Tenant.dto";

@ApiTags("tenancy-tenants")
@ApiBearerAuth('JWT')
@Controller("tenancy/tenants")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TenantsController {
  constructor(
    @Inject("ITenancyTenantRepository")
    private readonly tenantRepository: ITenantRepository,
    @Inject("ITenancyWorkspaceRepository")
    private readonly workspaceRepository: IWorkspaceRepository,
  ) {}

  /** Platform admins (Super Administrator / Super Human) bypass org scoping. */
  private isPlatformAdmin(req: any): boolean {
    return RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
  }

  /**
   * IDOR guard: a tenant carries no organizationId, so resolve its owning org
   * through its workspace and verify it matches the caller's org (platform
   * admins bypass). Reuses NotFoundException so cross-org probes cannot
   * distinguish "exists in another org" from "does not exist".
   */
  private async assertTenantInScope(tenant: Tenant, req: any): Promise<void> {
    if (this.isPlatformAdmin(req)) return;
    const workspace = await this.workspaceRepository.findById(
      tenant.getWorkspaceId(),
    );
    if (
      !workspace ||
      workspace.getOrganizationId().getValue() !== req.user?.organizationId
    ) {
      throw new NotFoundException(
        `Tenant with ID ${tenant.getId().getValue()} not found`,
      );
    }
  }

  @Get()
  @RequirePermissions("tenants:read")
  @ApiOperation({
    summary: "List tenants",
    description: "Get all tenants, optionally filtered by workspace",
  })
  @ApiQuery({
    name: "workspaceId",
    required: false,
    description: "Filter by workspace ID",
  })
  @ApiResponse({
    status: 200,
    description: "List of tenants",
    type: [TenantResponseDto],
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async list(
    @Request() req: any,
    @Query("workspaceId") workspaceId?: string,
  ): Promise<TenantResponseDto[]> {
    // Platform admins may enumerate across all organizations.
    if (this.isPlatformAdmin(req)) {
      const tenants = await this.tenantRepository.findAll(
        workspaceId ? WorkspaceId.create(workspaceId) : undefined,
      );
      return tenants.map((tenant) => this.toResponse(tenant));
    }

    // Org-scoped callers: tenants carry no organizationId, so resolve the set
    // of workspaces owned by the caller's org and filter tenants against it.
    if (!req.user?.organizationId) return [];
    const orgWorkspaces = await this.workspaceRepository.findAll(
      OrganizationId.create(req.user.organizationId),
    );
    const allowedWorkspaceIds = new Set(
      orgWorkspaces.map((ws) => ws.getId().getValue()),
    );
    // A workspaceId filter outside the caller's org yields nothing.
    if (workspaceId && !allowedWorkspaceIds.has(workspaceId)) {
      return [];
    }
    const tenants = await this.tenantRepository.findAll(
      workspaceId ? WorkspaceId.create(workspaceId) : undefined,
    );
    const scoped = workspaceId
      ? tenants
      : tenants.filter((tenant) =>
          allowedWorkspaceIds.has(tenant.getWorkspaceId().getValue()),
        );
    return scoped.map((tenant) => this.toResponse(tenant));
  }

  @Get(":id")
  @RequirePermissions("tenants:read")
  @ApiOperation({
    summary: "Get tenant by ID",
    description: "Get a specific tenant by its ID",
  })
  @ApiParam({ name: "id", description: "Tenant UUID", type: "string" })
  @ApiResponse({
    status: 200,
    description: "Tenant details",
    type: TenantResponseDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async getById(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<TenantResponseDto> {
    const tenant = await this.tenantRepository.findById(TenantId.create(id));
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }
    await this.assertTenantInScope(tenant, req);
    return this.toResponse(tenant);
  }

  @Post()
  @RequirePermissions("tenants:create")
  @ApiOperation({
    summary: "Create tenant",
    description: "Create a new tenant within a workspace",
  })
  @ApiBody({ type: CreateTenantDto })
  @ApiResponse({
    status: 201,
    description: "Tenant created successfully",
    type: TenantResponseDto,
  })
  @ApiResponse({ status: 400, description: "Invalid input data" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 409, description: "Tenant code already exists" })
  async create(
    @Request() req: any,
    @Body() dto: CreateTenantDto,
  ): Promise<TenantResponseDto> {
    const existing = await this.tenantRepository.findByCode(dto.code);
    if (existing) {
      throw new ConflictException(
        `Tenant with code '${dto.code}' already exists`,
      );
    }

    // IDOR guard: the parent workspace must belong to the caller's org before a
    // tenant may be created inside it (platform admins bypass). Reuses
    // NotFoundException so cross-org probes cannot distinguish "exists in
    // another org" from "does not exist".
    if (!this.isPlatformAdmin(req)) {
      const workspace = await this.workspaceRepository.findById(
        WorkspaceId.create(dto.workspaceId),
      );
      if (
        !workspace ||
        workspace.getOrganizationId().getValue() !== req.user?.organizationId
      ) {
        throw new NotFoundException(
          `Workspace with ID ${dto.workspaceId} not found`,
        );
      }
    }

    const tenant = Tenant.create(
      dto.name,
      dto.code,
      WorkspaceId.create(dto.workspaceId),
      dto.description,
    );
    await this.tenantRepository.save(tenant);
    return this.toResponse(tenant);
  }

  @Patch(":id")
  @RequirePermissions("tenants:update")
  @ApiOperation({
    summary: "Update tenant",
    description: "Update tenant details",
  })
  @ApiParam({ name: "id", description: "Tenant UUID", type: "string" })
  @ApiBody({ type: UpdateTenantDto })
  @ApiResponse({
    status: 200,
    description: "Tenant updated successfully",
    type: TenantResponseDto,
  })
  @ApiResponse({ status: 400, description: "Invalid input data" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async update(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantDto,
  ): Promise<TenantResponseDto> {
    const tenant = await this.tenantRepository.findById(TenantId.create(id));
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }
    await this.assertTenantInScope(tenant, req);

    tenant.updateDetails(dto.name, dto.description);
    await this.tenantRepository.save(tenant);
    return this.toResponse(tenant);
  }

  @Delete(":id")
  @RequirePermissions("tenants:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete tenant",
    description: "Soft delete a tenant",
  })
  @ApiParam({ name: "id", description: "Tenant UUID", type: "string" })
  @ApiResponse({ status: 204, description: "Tenant deleted successfully" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async delete(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    const tenant = await this.tenantRepository.findById(TenantId.create(id));
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }
    await this.assertTenantInScope(tenant, req);
    await this.tenantRepository.delete(TenantId.create(id));
  }

  @Patch(":id/activate")
  @RequirePermissions("tenants:update")
  @ApiOperation({
    summary: "Activate tenant",
    description: "Activate a deactivated tenant",
  })
  @ApiParam({ name: "id", description: "Tenant UUID", type: "string" })
  @ApiResponse({
    status: 200,
    description: "Tenant activated successfully",
    type: TenantResponseDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async activate(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<TenantResponseDto> {
    const tenant = await this.tenantRepository.findById(TenantId.create(id));
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }
    await this.assertTenantInScope(tenant, req);

    tenant.activate();
    await this.tenantRepository.save(tenant);
    return this.toResponse(tenant);
  }

  @Patch(":id/deactivate")
  @RequirePermissions("tenants:update")
  @ApiOperation({
    summary: "Deactivate tenant",
    description: "Deactivate an active tenant",
  })
  @ApiParam({ name: "id", description: "Tenant UUID", type: "string" })
  @ApiResponse({
    status: 200,
    description: "Tenant deactivated successfully",
    type: TenantResponseDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Tenant not found" })
  async deactivate(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<TenantResponseDto> {
    const tenant = await this.tenantRepository.findById(TenantId.create(id));
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }
    await this.assertTenantInScope(tenant, req);

    tenant.deactivate();
    await this.tenantRepository.save(tenant);
    return this.toResponse(tenant);
  }

  private toResponse(tenant: Tenant): TenantResponseDto {
    const response = new TenantResponseDto();
    response.tenantId = tenant.getId().getValue();
    response.name = tenant.getName();
    response.code = tenant.getCode();
    response.description = tenant.getDescription();
    response.workspaceId = tenant.getWorkspaceId().getValue();
    response.isActive = tenant.getIsActive();
    response.createdAt = tenant.getCreatedAt();
    response.updatedAt = tenant.getUpdatedAt();
    return response;
  }
}
