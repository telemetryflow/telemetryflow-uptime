import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { TenantContext } from "@/modules/query/domain/value-objects";
import {
  QueryServicesQuery,
  GetServiceByIdQuery,
  QueryServiceDependenciesQuery,
  GetServiceMapQuery,
  GetServiceTopologyQuery,
  GetTraceDependenciesQuery,
  GetServiceTraceMetricsQuery,
  GetServiceApplicationsQuery,
  GetServiceApplicationTrendsQuery,
} from "@/modules/query/application/queries";
import {
  CreateServiceCommand,
  UpdateServiceCommand,
  DeleteServiceCommand,
  CreateServiceDependencyCommand,
  DeleteServiceDependencyCommand,
} from "../../application/commands";
import { ServiceType, ServiceStatus } from "../../domain/aggregates/Service";
import {
  DependencyType,
  DependencyStatus,
} from "../../domain/aggregates/ServiceDependency";

// DTOs
export class CreateServiceDto {
  name: string;
  type: ServiceType;
  version?: string;
  description?: string;
  endpoint?: string;
  namespace?: string;
  environment?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export class UpdateServiceDto {
  name?: string;
  type?: ServiceType;
  version?: string;
  description?: string;
  endpoint?: string;
  namespace?: string;
  environment?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export class CreateDependencyDto {
  sourceServiceId: string;
  targetServiceId: string;
  type: DependencyType;
  protocol?: string;
  metadata?: Record<string, unknown>;
}

export class ServiceResponseDto {
  id: string;
  name: string;
  type: ServiceType;
  status: ServiceStatus;
  version?: string;
  description?: string;
  endpoint?: string;
  namespace?: string;
  environment?: string;
  tags: string[];
  metadata?: Record<string, unknown>;
  health?: {
    healthScore: number;
    uptime: number;
    avgLatency: number;
    errorRate: number;
    requestRate: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export class DependencyResponseDto {
  id: string;
  sourceServiceId: string;
  targetServiceId: string;
  type: DependencyType;
  status: DependencyStatus;
  protocol?: string;
  latencyMs?: number;
  errorRate?: number;
  requestRate?: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class ServiceMapResponseDto {
  services: ServiceResponseDto[];
  dependencies: DependencyResponseDto[];
}

@ApiTags("Service Map")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("monitoring/service-map")
export class ServiceMapController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get complete service map" })
  @ApiQuery({ name: "namespace", required: false })
  @ApiQuery({ name: "environment", required: false })
  @ApiResponse({
    status: 200,
    description: "Service map with all services and dependencies",
  })
  async getServiceMap(
    @Request() req: any,
    @Query("namespace") namespace?: string,
    @Query("environment") environment?: string,
  ): Promise<ServiceMapResponseDto> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceMapQuery(tenantContext, namespace, environment),
    );
  }

  @Get("services")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "List all services" })
  @ApiQuery({ name: "type", required: false, enum: ServiceType })
  @ApiQuery({ name: "status", required: false, enum: ServiceStatus })
  @ApiQuery({ name: "namespace", required: false })
  @ApiResponse({ status: 200, description: "List of services" })
  async listServices(
    @Request() req: any,
    @Query("type") type?: ServiceType,
    @Query("status") status?: ServiceStatus,
    @Query("namespace") namespace?: string,
  ): Promise<ServiceResponseDto[]> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new QueryServicesQuery(tenantContext, { type, status, namespace }),
    );
  }

  @Get("services/:id")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get service by ID" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({ status: 200, description: "Service details" })
  @ApiResponse({ status: 404, description: "Service not found" })
  async getService(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<ServiceResponseDto> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceByIdQuery(tenantContext, id),
    );
  }

  @Post("services")
  @RequirePermissions("monitoring:service-map:write")
  @ApiOperation({ summary: "Create service" })
  @ApiResponse({ status: 201, description: "Service created" })
  async createService(
    @Request() req: any,
    @Body() dto: CreateServiceDto,
  ): Promise<ServiceResponseDto> {
    return await this.commandBus.execute(
      new CreateServiceCommand(
        req.user?.organizationId,
        dto.name,
        dto.type,
        dto.version,
        dto.description,
        dto.endpoint,
        dto.namespace,
        dto.environment,
        dto.tags,
        dto.metadata,
      ),
    );
  }

  @Put("services/:id")
  @RequirePermissions("monitoring:service-map:write")
  @ApiOperation({ summary: "Update service" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({ status: 200, description: "Service updated" })
  async updateService(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceResponseDto> {
    return await this.commandBus.execute(
      new UpdateServiceCommand(
        id,
        req.user?.organizationId,
        dto.name,
        dto.type,
        dto.version,
        dto.description,
        dto.endpoint,
        dto.namespace,
        dto.environment,
        dto.tags,
        dto.metadata,
      ),
    );
  }

  @Delete("services/:id")
  @RequirePermissions("monitoring:service-map:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete service" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({ status: 204, description: "Service deleted" })
  async deleteService(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    await this.commandBus.execute(
      new DeleteServiceCommand(id, req.user?.organizationId),
    );
  }

  @Get("services/:id/dependencies")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get service dependencies" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({ status: 200, description: "Service dependencies" })
  async getServiceDependencies(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<DependencyResponseDto[]> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new QueryServiceDependenciesQuery(tenantContext, { sourceServiceId: id }),
    );
  }

  @Get("services/:id/health")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get service health metrics" })
  @ApiParam({ name: "id", type: "string" })
  @ApiQuery({ name: "from", required: false })
  @ApiQuery({ name: "to", required: false })
  @ApiResponse({ status: 200, description: "Service health metrics" })
  async getServiceHealth(
    @Request() req: any,
    @Param("id") id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceByIdQuery(tenantContext, id),
    );
  }

  @Post("dependencies")
  @RequirePermissions("monitoring:service-map:write")
  @ApiOperation({ summary: "Create service dependency" })
  @ApiResponse({ status: 201, description: "Dependency created" })
  async createDependency(
    @Request() req: any,
    @Body() dto: CreateDependencyDto,
  ): Promise<DependencyResponseDto> {
    return await this.commandBus.execute(
      new CreateServiceDependencyCommand(
        req.user?.organizationId,
        dto.sourceServiceId,
        dto.targetServiceId,
        dto.type,
        dto.protocol,
        dto.metadata,
      ),
    );
  }

  @Delete("dependencies/:id")
  @RequirePermissions("monitoring:service-map:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete dependency" })
  @ApiParam({ name: "id", type: "string" })
  @ApiResponse({ status: 204, description: "Dependency deleted" })
  async deleteDependency(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    await this.commandBus.execute(
      new DeleteServiceDependencyCommand(id, req.user?.organizationId),
    );
  }

  @Get("dependencies")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get service dependencies from trace data" })
  @ApiResponse({ status: 200, description: "Service dependency edges discovered from traces" })
  async getTraceDependencies(
    @Request() req: any,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetTraceDependenciesQuery(tenantContext),
    );
  }

  @Get("topology")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get service topology graph" })
  @ApiQuery({ name: "depth", required: false, type: "number" })
  @ApiResponse({ status: 200, description: "Service topology" })
  async getTopology(
    @Request() req: any,
    @Query("depth") depth?: number,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceTopologyQuery(tenantContext, depth),
    );
  }

  @Get("applications")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({
    summary:
      "List Kubernetes applications with real per-pod resource metrics (Coroot Phase 1)",
  })
  @ApiResponse({
    status: 200,
    description:
      "Applications joined to real pod CPU/memory/disk/network usage; RED metrics null in Phase 1",
  })
  async getServiceApplications(@Request() req: any): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceApplicationsQuery(tenantContext),
    );
  }

  @Get("applications/trends")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({
    summary:
      "Per-application resource time-series (real pod CPU/memory/disk/network)",
  })
  @ApiQuery({ name: "name", required: true, description: "Application/service name" })
  @ApiQuery({ name: "namespace", required: true })
  @ApiQuery({ name: "from", required: true, description: "ISO 8601 start" })
  @ApiQuery({ name: "to", required: true, description: "ISO 8601 end" })
  @ApiResponse({
    status: 200,
    description:
      "Bucketed cpu[milliCores]/memory[Mi]/disk[Mi]/network[bytesPerSec] series summed across the app's pods; empty arrays where no real data",
  })
  async getServiceApplicationTrends(
    @Request() req: any,
    @Query("name") name: string,
    @Query("namespace") namespace: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceApplicationTrendsQuery(
        tenantContext,
        name,
        namespace,
        from,
        to,
      ),
    );
  }

  @Get("services/:id/metrics")
  @RequirePermissions("monitoring:service-map:read")
  @ApiOperation({ summary: "Get detailed service metrics from trace data" })
  @ApiParam({ name: "id", type: "string", description: "Service name (as it appears in traces)" })
  @ApiResponse({ status: 200, description: "Service trace metrics with top endpoints and time-series" })
  async getServiceTraceMetrics(
    @Request() req: any,
    @Param("id") serviceName: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceTraceMetricsQuery(tenantContext, serviceName),
    );
  }
}
