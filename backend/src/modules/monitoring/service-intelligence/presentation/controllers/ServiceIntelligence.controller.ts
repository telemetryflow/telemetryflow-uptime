import { Controller, Get, Param, Query, UseGuards, Request } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { TenantContext } from "@/modules/query/domain/value-objects";
import { ListServiceIntelligenceQuery } from "../../application/queries/ListServiceIntelligence.query";
import { GetServiceResourcesQuery } from "../../application/queries/GetServiceResources.query";
import { GetServiceRedUseQuery } from "../../application/queries/GetServiceRedUse.query";
import { GetServiceCorrelationsQuery } from "../../application/queries/GetServiceCorrelations.query";
import { GetServiceNetworkQuery } from "../../application/queries/GetServiceNetwork.query";
import { GetServiceBackendsQuery } from "../../application/queries/GetServiceBackends.query";

/**
 * Service Intelligence Controller — Phase 1 (Discover Services).
 *
 * Read-only. Org-scoped exactly like ServiceMap.controller.ts (TenantContext
 * from the JWT). GET /services delegates to ListServiceIntelligenceQuery, which
 * in turn reuses the existing GetServiceTopologyQuery — no new SQL.
 */
@ApiTags("Service Intelligence")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("monitoring/service-intelligence")
export class ServiceIntelligenceController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get("services")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary: "Discover services (trace-first) with summary rollup",
  })
  @ApiResponse({
    status: 200,
    description: "Discovered services + summary { services, summary }",
  })
  async listServices(@Request() req: any): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new ListServiceIntelligenceQuery(tenantContext),
    );
  }

  @Get("services/:id/resources")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary:
      "Resources of a service (Phase 2) — real per-pod cpu/mem/disk/net + USE trends",
  })
  @ApiResponse({
    status: 200,
    description: "Service resources { service, stat, resources, trends }",
  })
  async getServiceResources(
    @Request() req: any,
    @Param("id") id: string,
    @Query("name") name?: string,
    @Query("namespace") namespace?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceResourcesQuery(
        tenantContext,
        id,
        name,
        namespace,
        from,
        to,
      ),
    );
  }

  @Get("services/:id/red-use")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary:
      "RED/USE of a service (Phase 3) — trace-derived RED (rate/errors/latency + top endpoints) + USE trends",
  })
  @ApiResponse({
    status: 200,
    description:
      "Service RED/USE { service, red, timeSeries, topEndpoints, use }; RED null when the SERVICEMAP_RED_FROM_TRACES flag/trace data is absent",
  })
  async getServiceRedUse(
    @Request() req: any,
    @Param("id") id: string,
    @Query("name") name?: string,
    @Query("namespace") namespace?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceRedUseQuery(tenantContext, id, name, namespace, from, to),
    );
  }

  @Get("services/:id/correlations")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary:
      "Correlation of a service (Phase 4) — trace-discovered service subgraph correlated with its recent + error logs",
  })
  @ApiResponse({
    status: 200,
    description:
      "Service correlations { service, graph: { nodes, edges }, logs, stat }; graph/logs empty when no trace/log data",
  })
  async getServiceCorrelations(
    @Request() req: any,
    @Param("id") id: string,
    @Query("name") name?: string,
    @Query("namespace") namespace?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceCorrelationsQuery(
        tenantContext,
        id,
        name,
        namespace,
        from,
        to,
      ),
    );
  }

  @Get("services/:id/network")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary:
      "Network correlation of a service (Phase 5) — namespace-scoped Network Monitoring subgraph + flows",
  })
  @ApiResponse({
    status: 200,
    description:
      "Service network { service, graph: { nodes, edges }, flows, stat }; graph/flows empty when the service has no namespace or no NWM nodes in it",
  })
  async getServiceNetwork(
    @Request() req: any,
    @Param("id") id: string,
    @Query("name") name?: string,
    @Query("namespace") namespace?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceNetworkQuery(tenantContext, id, name, namespace, from, to),
    );
  }

  @Get("services/:id/backends")
  @RequirePermissions("monitoring:service-intelligence:read")
  @ApiOperation({
    summary:
      "Backing stores of a service (Phase 6) — trace-derived database/cache/queue dependencies + their health",
  })
  @ApiResponse({
    status: 200,
    description:
      "Service backends { service, backends: [{ name, kind, engine, latency, errorRate, health, ... }], stat }; empty when the service has no database/cache/queue dependency. Deep-monitoring instance columns are null when no real instance match exists (never fabricated)",
  })
  async getServiceBackends(
    @Request() req: any,
    @Param("id") id: string,
    @Query("name") name?: string,
    @Query("namespace") namespace?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    const tenantContext = TenantContext.create({
      organizationId: req.user?.organizationId,
    });
    return await this.queryBus.execute(
      new GetServiceBackendsQuery(tenantContext, id, name, namespace, from, to),
    );
  }
}
