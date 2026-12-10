import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Request,
  BadRequestException,
  Inject,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { ListServicesQuery } from "../../application/queries/ListServices.query";
import { ListIngressesQuery } from "../../application/queries/ListIngresses.query";
import { ListGatewaysQuery } from "../../application/queries/ListGateways.query";
import { ListHttpRoutesQuery } from "../../application/queries/ListHttpRoutes.query";
import {
  IKubernetesServiceRepository,
  KUBERNETES_SERVICE_REPOSITORY,
} from "../../domain/repositories/IServiceRepository";

/**
 * Controller for Kubernetes networking resources: Services, Endpoints, Ingresses.
 *
 * - Services: Persisted in PostgreSQL, queried via CQRS
 * - Endpoints: Derived from services table (endpoint_count per service)
 * - Ingresses: Persisted in PostgreSQL, queried via CQRS
 */
@ApiTags("monitoring-kubernetes")
@ApiBearerAuth()
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NetworkResourcesController {
  constructor(
    private readonly queryBus: QueryBus,
    @Inject(KUBERNETES_SERVICE_REPOSITORY)
    private readonly serviceRepository: IKubernetesServiceRepository,
  ) {}

  // ── Services (from PostgreSQL) ──────────────────────────────────────────────

  @Get("clusters/:clusterId/services")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Services in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Page size" })
  @ApiQuery({ name: "namespaceId", required: false, type: String, description: "Filter by namespace ID" })
  @ApiQuery({ name: "name", required: false, type: String, description: "Filter by service name" })
  @ApiQuery({ name: "type", required: false, type: String, description: "Filter by service type (ClusterIP, NodePort, LoadBalancer)" })
  @ApiResponse({ status: 200, description: "List of services" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async listServices(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
    @Query("type") type?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    return this.queryBus.execute(
      new ListServicesQuery(clusterId, req.user.organizationId, page, limit, namespaceId, name, type),
    );
  }

  // ── Endpoints (derived from services) ──────────────────────────────────────

  @Get("clusters/:clusterId/endpoints")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Endpoints in Cluster (derived from services)" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Page size" })
  @ApiQuery({ name: "namespaceId", required: false, type: String, description: "Filter by namespace ID" })
  @ApiQuery({ name: "name", required: false, type: String, description: "Filter by endpoint name" })
  @ApiResponse({ status: 200, description: "List of endpoints" })
  async listEndpoints(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const result = await this.serviceRepository.findAll(
      { clusterId, organizationId: req.user.organizationId, namespaceId, name },
      { page, limit },
    );

    return {
      endpoints: result.services.map((svc) => ({
        id: svc.getId(),
        name: svc.getName(),
        namespace: svc.getNamespace(),
        endpoints: svc.getEndpointCount() > 0
          ? `${svc.getEndpointCount()} address${svc.getEndpointCount() > 1 ? "es" : ""}`
          : "<none>",
        readyAddresses: svc.getEndpointCount(),
        ports: svc.getFormattedPorts(),
        age: svc.getCreatedAt(),
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }

  // ── Ingresses (from PostgreSQL) ────────────────────────────────────────────

  @Get("clusters/:clusterId/ingresses")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Ingresses in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Page size" })
  @ApiQuery({ name: "namespaceId", required: false, type: String, description: "Filter by namespace ID" })
  @ApiQuery({ name: "name", required: false, type: String, description: "Filter by ingress name" })
  @ApiResponse({ status: 200, description: "List of ingresses" })
  async listIngresses(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    return this.queryBus.execute(
      new ListIngressesQuery(clusterId, req.user.organizationId, page, limit, namespaceId, name),
    );
  }

  // ── Gateways (Gateway API, from PostgreSQL) ────────────────────────────────

  @Get("clusters/:clusterId/gateways")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Gateways (Gateway API) in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Page size" })
  @ApiQuery({ name: "namespaceId", required: false, type: String, description: "Filter by namespace ID" })
  @ApiQuery({ name: "name", required: false, type: String, description: "Filter by gateway name" })
  @ApiResponse({ status: 200, description: "List of gateways" })
  async listGateways(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    return this.queryBus.execute(
      new ListGatewaysQuery(clusterId, req.user.organizationId, page, limit, namespaceId, name),
    );
  }

  // ── HTTPRoutes (Gateway API, from PostgreSQL) ──────────────────────────────

  @Get("clusters/:clusterId/httproutes")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List HTTPRoutes (Gateway API) in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Page size" })
  @ApiQuery({ name: "namespaceId", required: false, type: String, description: "Filter by namespace ID" })
  @ApiQuery({ name: "name", required: false, type: String, description: "Filter by route name" })
  @ApiResponse({ status: 200, description: "List of HTTPRoutes" })
  async listHttpRoutes(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    return this.queryBus.execute(
      new ListHttpRoutesQuery(clusterId, req.user.organizationId, page, limit, namespaceId, name),
    );
  }
}
