import { resolveOrganizationId, getDefaultOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { TenantContext } from "@/modules/query/domain/value-objects";
import {
  QueryVMsQuery,
  GetVMByIdQuery,
} from "@/modules/query/application/queries";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  RegisterVMCommand,
  UpdateVMCommand,
  DeregisterVMCommand,
  RecordVMHeartbeatCommand,
} from "../../application/commands";

@ApiTags("monitoring-vms")
@ApiBearerAuth()
@Controller("monitoring/vms")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class VMController {
  private readonly cache = getModuleCache("vm");

  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
    private readonly clickhouse: ClickHouseService,
  ) {}

  @Get()
  @RequirePermissions("monitoring:vm:read")
  @ApiOperation({ summary: "List virtual machines", description: "Returns a paginated list of virtual machines in the organization" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "provider", required: false, type: String })
  @ApiQuery({ name: "status", required: false, type: String })
  @ApiResponse({ status: 200, description: "Paginated list of virtual machines" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 20,
    @Query("provider") provider?: string,
    @Query("status") status?: string,
  ) {
    const orgId = user.organizationId;
    if (!orgId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const tenantContext = TenantContext.create({ organizationId: orgId });
    const filter: Record<string, string> = {};
    if (provider) filter.provider = provider;
    if (status) filter.status = status;
    return this.queryBus.execute(
      new QueryVMsQuery(tenantContext, filter, { page, limit }),
    );
  }

  @Post()
  @RequirePermissions("monitoring:vm:write")
  @ApiOperation({ summary: "Register a virtual machine", description: "Register a new virtual machine in the platform" })
  @ApiResponse({ status: 201, description: "Virtual machine registered successfully" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 409, description: "VM with same name already exists in organization" })
  async register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: any,
  ) {
    const command = new RegisterVMCommand(
      dto.name,
      (user.organizationId || getDefaultOrgId()),
      dto.provider,
      dto.osType,
      dto.displayName,
      dto.hostname,
      dto.ipAddresses,
      dto.instanceType,
      dto.region,
      dto.zone,
      dto.osName,
      dto.osVersion,
      dto.cpuCores,
      dto.memoryGb,
      dto.diskGb,
      dto.agentId,
      dto.labels,
      dto.tags,
      dto.workspaceId,
      user.tenantId,
    );
    const vm = await this.commandBus.execute(command);
    return vm;
  }

  @Get(":id")
  @RequirePermissions("monitoring:vm:read")
  @ApiOperation({ summary: "Get VM by ID", description: "Retrieve a single virtual machine by its UUID" })
  @ApiParam({ name: "id", description: "VM UUID" })
  @ApiResponse({ status: 200, description: "Virtual machine found" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Virtual machine not found" })
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const orgId = user.organizationId;
    if (!orgId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const tenantContext = TenantContext.create({ organizationId: orgId });
    return this.queryBus.execute(new GetVMByIdQuery(tenantContext, id));
  }

  @Put(":id")
  @RequirePermissions("monitoring:vm:write")
  @ApiOperation({ summary: "Update VM", description: "Update a virtual machine's properties" })
  @ApiParam({ name: "id", description: "VM UUID" })
  @ApiResponse({ status: 200, description: "Virtual machine updated successfully" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Virtual machine not found" })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: any,
  ) {
    const command = new UpdateVMCommand(
      id,
      (user.organizationId || getDefaultOrgId()),
      dto.name,
      dto.displayName,
      dto.hostname,
      dto.ipAddresses,
      dto.instanceType,
      dto.region,
      dto.zone,
      dto.osName,
      dto.osVersion,
      dto.cpuCores,
      dto.memoryGb,
      dto.diskGb,
      dto.agentId,
      dto.labels,
      dto.tags,
    );
    const vm = await this.commandBus.execute(command);
    return vm;
  }

  @Delete(":id")
  @RequirePermissions("monitoring:vm:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Deregister VM", description: "Soft-delete a virtual machine from the platform" })
  @ApiParam({ name: "id", description: "VM UUID" })
  @ApiResponse({ status: 204, description: "Virtual machine deregistered successfully" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Virtual machine not found" })
  async deregister(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const command = new DeregisterVMCommand(id, (user.organizationId || getDefaultOrgId()));
    await this.commandBus.execute(command);
  }

  @Post(":id/heartbeat")
  @RequirePermissions("monitoring:vm:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Record VM heartbeat", description: "Update the last-seen timestamp and set VM status to RUNNING" })
  @ApiParam({ name: "id", description: "VM UUID" })
  @ApiResponse({ status: 200, description: "Heartbeat recorded successfully" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Virtual machine not found" })
  async heartbeat(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: any,
  ) {
    const command = new RecordVMHeartbeatCommand(id, (user.organizationId || getDefaultOrgId()));
    const result = await this.commandBus.execute(command);
    return result || { success: true };
  }

  @Get(":id/metrics")
  @RequirePermissions("monitoring:vm:read")
  @ApiOperation({ summary: "Get VM metrics", description: "Retrieve time-series metrics for a virtual machine from ClickHouse" })
  @ApiParam({ name: "id", description: "VM UUID" })
  @ApiResponse({ status: 200, description: "VM metrics time-series data" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Virtual machine not found" })
  @ApiQuery({ name: "from", required: false, type: String, description: "ISO timestamp start" })
  @ApiQuery({ name: "to", required: false, type: String, description: "ISO timestamp end" })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  async getMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("metricName") metricName?: string,
    @Query("limit") limit?: number,
  ) {
    // SECURITY: fail closed on an org-less token (mirror list/get). The CH sink
    // drops the organization_id filter entirely when org is undefined, which
    // would return this vmId's metrics regardless of owning org (cross-tenant).
    const orgId = user.organizationId;
    if (!orgId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const cacheKey = MetricsCache.buildKey({
      op: "getMetrics",
      vmId: id,
      from,
      to,
      metricName,
      organizationId: orgId,
      limit: limit || 1000,
    });
    const cached = this.cache.get<{ metrics: unknown[]; vm: string; from?: string; to?: string }>(cacheKey);
    if (cached) return cached;

    const metrics = await this.clickhouse.queryVMMetrics({
      vmId: id,
      startTime: from ? new Date(from) : undefined,
      endTime: to ? new Date(to) : undefined,
      metricName,
      organizationId: orgId,
      limit: limit || 1000,
    });
    const result = { metrics, vm: id, from, to };
    this.cache.set(cacheKey, result);
    return result;
  }
}
