import { resolveOrganizationId, getDefaultOrgId, requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiBody,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { TfoApiKeyGuard } from "@/modules/monitoring/agent/presentation/guards/TfoApiKey.guard";
import { SkipJwt } from "@/modules/auth/decorators/skip-jwt.decorator";
import { StatsQueryDto } from "@/shared/dto";
import {
  GetKubernetesStatsQuery,
  GetKubernetesOverviewQuery,
  GetK8sNodeMetricsQuery,
  GetResourceTopologyTrendsQuery,
  GetPodLogsQuery,
  GetApiServerMetricsQuery,
  GetCoreDnsMetricsQuery,
} from "../../application/queries";
import { GetPodDetailQuery } from "../../application/queries/GetPodDetail.query";
import { GetNodeDetailQuery } from "../../application/queries/GetNodeDetail.query";
import type { NodeMetricsResponse } from "../../application/handlers/GetK8sNodeMetrics.handler";
import type { ResourceTopologyTrendsResponse } from "../../application/handlers/GetResourceTopologyTrends.handler";
import { KubernetesStatsResponseDto, ClusterResponseDto } from "../../application/dto";
import type { K8sOverviewResponse } from "../../application/handlers/GetKubernetesOverview.handler";
import { PodLogsResponseDto } from "../../application/dto/PodLogsResponse.dto";
import type { ApiServerMetricsResponse } from "../../application/handlers/GetApiServerMetrics.handler";
import type { CoreDnsMetricsResponse } from "../../application/handlers/GetCoreDnsMetrics.handler";
import {
  RegisterClusterCommand,
  AgentRegisterClusterCommand,
  UpdateClusterCommand,
  DeregisterClusterCommand,
  SyncClusterStateCommand,
  BindApiKeyToClusterCommand,
} from "../../application/commands";

import { TenantContext } from "@/modules/query/domain/value-objects";
import {
  GetK8sClusterByIdQuery,
  QueryK8sNamespacesQuery,
  QueryK8sNodesQuery,
  QueryK8sPodsQuery,
} from "@/modules/query/application/queries";
import { ListClustersQuery } from "../../application/queries";

@ApiTags("monitoring-kubernetes")
@ApiBearerAuth()
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ClusterController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Get("stats")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get Kubernetes Statistics",
    description:
      "Returns aggregated statistics for Kubernetes resources including clusters, nodes, pods, and deployments",
  })
  @ApiResponse({ status: 200, type: KubernetesStatsResponseDto })
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: StatsQueryDto,
  ): Promise<KubernetesStatsResponseDto> {
    // SECURITY: pin org to the JWT; never honour a client-supplied
    // query.organizationId (org-less token must fail closed, not read another org).
    const effectiveOrgId = requireOrgId(user);
    const statsQuery = new GetKubernetesStatsQuery(
      effectiveOrgId,
      query.workspaceId,
      undefined,
      query.from ? new Date(query.from) : undefined,
      query.to ? new Date(query.to) : undefined,
    );
    return await this.queryBus.execute(statsQuery);
  }

  @Get("overview")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get Kubernetes Dashboard Overview",
    description:
      "Returns overview data for the Kubernetes dashboard including cluster info, resource counts, and time-series data",
  })
  @ApiQuery({ name: "clusterId", required: false, type: String })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["5m", "15m", "30m", "1h", "3h", "6h", "12h", "24h", "2d", "7d", "14d", "30d", "90d"],
    description:
      "Time window for time-series data (selects appropriate ClickHouse MV: 1m/5m/1h/6h/1d granularity)",
  })
  @ApiQuery({ name: "namespace", required: false, type: String, description: "Filter by Kubernetes namespace" })
  @ApiQuery({ name: "node", required: false, type: String, description: "Filter by Kubernetes node name" })
  @ApiResponse({ status: 200, description: "Kubernetes dashboard overview with time-series data" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: StatsQueryDto,
    @Query("clusterId") clusterId?: string,
    @Query("interval") interval: string = "1h",
    @Query("namespace") namespace?: string,
    @Query("node") node?: string,
  ): Promise<K8sOverviewResponse> {
    // SECURITY: pin org to the JWT; never honour a client-supplied
    // query.organizationId (org-less token must fail closed, not read another org).
    const effectiveOrgId = requireOrgId(user);
    return this.queryBus.execute(
      new GetKubernetesOverviewQuery(
        effectiveOrgId,
        query.workspaceId,
        clusterId,
        interval,
        namespace,
        node,
      ),
    );
  }

  @Get("clusters/:id/metrics/nodes")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get Per-Node Metrics Time Series",
    description:
      "Returns per-node CPU%, Memory%, Disk (GiB) and Network (Mbps) time-series from ClickHouse materialized views",
  })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["5m", "15m", "30m", "1h", "3h", "6h", "12h", "24h", "2d", "7d", "14d", "30d", "90d"],
    description: "Time window — selects appropriate ClickHouse MV (1m/5m/1h/6h/1d granularity)",
  })
  @ApiResponse({ status: 200, description: "Per-node CPU%, Memory%, Disk (GiB), Network (Mbps) time-series" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async getNodeMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("interval") interval: string = "1h",
  ): Promise<NodeMetricsResponse> {
    return this.queryBus.execute(
      new GetK8sNodeMetricsQuery(id, (user.organizationId || getDefaultOrgId()), interval),
    );
  }

  @Get("clusters/:id/resource-topology/trends")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get Per-Workload Resource Usage Trends",
    description:
      "Returns a single workload's CPU (mCore), Memory (Mi), Pod count and Utilization (%) time-series from ClickHouse, aggregated over the workload's pods. Powers the Resource Topology detail drawer (K8S10330-K8S10333).",
  })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({ name: "namespace", required: true, type: String })
  @ApiQuery({ name: "workload", required: true, type: String, description: "Workload (Deployment) name" })
  @ApiQuery({ name: "kind", required: false, type: String })
  @ApiQuery({ name: "start", required: false, type: Number, description: "Window start (UTC epoch ms)" })
  @ApiQuery({ name: "end", required: false, type: Number, description: "Window end (UTC epoch ms)" })
  @ApiResponse({ status: 200, description: "Per-workload CPU/Memory/Pod-count/Utilization time-series" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async getResourceTopologyTrends(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("namespace") namespace: string,
    @Query("workload") workload: string,
    @Query("kind") kind = "Deployment",
    @Query("start") start?: string,
    @Query("end") end?: string,
  ): Promise<ResourceTopologyTrendsResponse> {
    const now = Date.now();
    const endMs = end ? Number(end) : now;
    const startMs = start ? Number(start) : now - 3600_000;
    return this.queryBus.execute(
      new GetResourceTopologyTrendsQuery(
        id,
        user.organizationId || getDefaultOrgId(),
        namespace ?? "",
        workload ?? "",
        kind ?? "Deployment",
        startMs,
        endMs,
      ),
    );
  }

  @Get("clusters")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Kubernetes Clusters" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "provider", required: false, type: String })
  @ApiQuery({ name: "status", required: false, type: String })
  @ApiResponse({ status: 200, description: "Paginated list of clusters" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async listClusters(
    @CurrentUser() user: AuthenticatedUser,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 20,
    @Query("provider") provider?: string,
    @Query("status") status?: string,
  ) {
    // SECURITY: fail closed on an org-less token — the repository drops the
    // org filter when organizationId is undefined, returning every tenant's
    // clusters. requireOrgId throws instead.
    return this.queryBus.execute(
      new ListClustersQuery(
        +page,
        +limit,
        requireOrgId(user),
        undefined,
        undefined,
        provider,
        status,
      ),
    );
  }

  /**
   * Agent-driven cluster registration using API key authentication.
   * Implements find-or-create semantics — safe to call on every agent restart.
   */
  @Post("clusters/agent-register")
  @SkipJwt()
  @UseGuards(TfoApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Auto-Register Kubernetes Cluster from TFO Agent (API Key Auth)",
    description:
      "Find-or-create a cluster by name within the agent's organization. Returns the cluster ID regardless of whether the cluster was newly created or already existed.",
  })
  @ApiResponse({ status: 200, description: "Cluster registered or found", schema: { properties: { id: { type: "string" }, name: { type: "string" }, isNew: { type: "boolean" } } } })
  @ApiResponse({ status: 401, description: "Invalid API key" })
  async agentRegisterCluster(
    @Req() req: any,
    @Body() dto: any,
  ): Promise<{ id: string; name: string; isNew: boolean }> {
    const command = new AgentRegisterClusterCommand(
      dto.name,
      req.apiKey.organizationId,
      dto.displayName || dto.name,
      dto.apiServerUrl,
      dto.version,
      dto.provider,
      dto.region,
      dto.labels,
      req.apiKey.workspaceId,
      undefined,         // tenantId
      req.apiKey.id,     // auto-bind: cluster is owned by the calling API key
    );
    return this.commandBus.execute(command);
  }

  @Post("clusters")
  @RequirePermissions("monitoring:kubernetes:write")
  @ApiOperation({
    summary: "Register a Kubernetes Cluster (Manual)",
    description:
      "Manually register a cluster. Optionally bind an API Key by passing `apiKeyId` — " +
      "the agent will use that key's credentials (tfk_/tfs_ headers) to authenticate " +
      "ingestion calls. If omitted the cluster starts unbound; use POST /clusters/:id/bind-api-key to bind later.",
  })
  @ApiResponse({ status: 201, type: ClusterResponseDto, description: "Cluster registered" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 409, description: "Cluster name already exists in organization" })
  async registerCluster(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: any,
  ) {
    const command = new RegisterClusterCommand(
      dto.name,
      (user.organizationId || getDefaultOrgId()),
      dto.displayName,
      dto.apiServerUrl,
      dto.version,
      dto.provider,
      dto.region,
      dto.labels,
      dto.annotations,
      dto.workspaceId,
      user.tenantId,
      dto.apiKeyId,   // optional: bind an existing API key at registration time
    );
    const clusterId = await this.commandBus.execute(command);
    return { id: clusterId };
  }

  @Get("clusters/:id")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Cluster by ID" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiResponse({ status: 200, description: "Cluster details" })
  @ApiResponse({ status: 404, description: "Cluster not found" })
  async getCluster(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: (user.organizationId || getDefaultOrgId()),
    });
    return this.queryBus.execute(new GetK8sClusterByIdQuery(tenantContext, id));
  }

  @Put("clusters/:id")
  @RequirePermissions("monitoring:kubernetes:write")
  @ApiOperation({ summary: "Update Cluster" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiResponse({ status: 200, description: "Cluster updated successfully" })
  @ApiResponse({ status: 404, description: "Cluster not found" })
  async updateCluster(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: any,
  ) {
    const command = new UpdateClusterCommand(
      id,
      (user.organizationId || getDefaultOrgId()),
      dto.name,
      dto.displayName,
      dto.apiServerUrl,
      dto.version,
      dto.region,
      dto.labels,
      dto.annotations,
      // Pass apiKeyId if provided (null = explicit unbind, undefined = leave unchanged)
      Object.prototype.hasOwnProperty.call(dto, "apiKeyId")
        ? (dto.apiKeyId as string | null)
        : undefined,
    );
    return this.commandBus.execute(command);
  }

  @Patch("clusters/:id/bind-api-key")
  @RequirePermissions("monitoring:kubernetes:write")
  @ApiOperation({
    summary: "Bind / Rebind / Unbind an API Key to a Cluster",
    description:
      "Associates a specific API Key with a cluster so the TFO Agent can authenticate " +
      "ingestion calls using Basic auth: `Authorization: Basic base64(<tfk_...>:<tfs_...>)`. " +
      "Pass `apiKeyId: null` to unbind the current key.",
  })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiResponse({
    status: 200,
    description: "Binding updated",
    schema: {
      properties: {
        clusterId: { type: "string" },
        apiKeyId: { type: "string", nullable: true },
      },
    },
  })
  @ApiResponse({ status: 404, description: "Cluster not found" })
  async bindApiKey(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: { apiKeyId: string | null },
  ) {
    return this.commandBus.execute(
      new BindApiKeyToClusterCommand(id, (user.organizationId || getDefaultOrgId()), dto.apiKeyId),
    );
  }

  @Delete("clusters/:id")
  @RequirePermissions("monitoring:kubernetes:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Deregister Cluster" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiResponse({ status: 204, description: "Cluster deregistered" })
  @ApiResponse({ status: 404, description: "Cluster not found" })
  async deregisterCluster(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const command = new DeregisterClusterCommand(id, (user.organizationId || getDefaultOrgId()));
    await this.commandBus.execute(command);
  }

  @Get("clusters/:id/nodes")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Nodes in Cluster" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiResponse({ status: 200, description: "List of nodes" })
  async listNodes(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 1000,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: (user.organizationId || getDefaultOrgId()),
    });
    return this.queryBus.execute(
      new QueryK8sNodesQuery(tenantContext, { clusterId: id }, { page: +page, limit: +limit }),
    );
  }

  @Get("clusters/:id/namespaces")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Namespaces in Cluster" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiResponse({ status: 200, description: "List of namespaces" })
  async listNamespaces(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: (user.organizationId || getDefaultOrgId()),
    });
    return this.queryBus.execute(
      new QueryK8sNamespacesQuery(tenantContext, { clusterId: id }),
    );
  }

  @Get("clusters/:id/pods")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Pods in Cluster" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({ name: "namespace", required: false, type: String })
  @ApiQuery({ name: "phase", required: false, type: String })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiResponse({ status: 200, description: "List of pods" })
  async listPods(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("namespace") namespace?: string,
    @Query("phase") phase?: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 1000,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: (user.organizationId || getDefaultOrgId()),
    });
    const filter = {
      clusterId: id,
      namespace,
      phase,
    } as import("@/modules/query/domain/types").K8sPodQueryFilter;
    return this.queryBus.execute(
      new QueryK8sPodsQuery(tenantContext, filter, { page: +page, limit: +limit }),
    );
  }

  @Get("clusters/:id/metrics")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Cluster Metrics (Legacy Snapshot)" })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "ISO datetime start" })
  @ApiQuery({ name: "to", required: false, type: String, description: "ISO datetime end" })
  @ApiResponse({ status: 200, description: "Cluster metrics snapshot" })
  async getClusterMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: (user.organizationId || getDefaultOrgId()),
    });
    const cluster = await this.queryBus.execute(
      new GetK8sClusterByIdQuery(tenantContext, id),
    );
    return { metrics: cluster?.metrics ?? [], clusterId: id, from, to };
  }

  @Get("api-server")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get API Server Metrics",
    description: "Returns Prometheus-sourced API Server time-series and stat card data",
  })
  @ApiQuery({ name: "interval", required: false, enum: ["5m", "15m", "30m", "3h", "6h", "12h", "24h", "7d", "30d"] })
  @ApiResponse({ status: 200, description: "API Server metrics" })
  async getApiServerMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Query("interval") interval: string = "1h",
  ): Promise<ApiServerMetricsResponse> {
    return this.queryBus.execute(
      new GetApiServerMetricsQuery((user.organizationId || getDefaultOrgId()), undefined, interval),
    );
  }

  @Get("coredns")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get CoreDNS Metrics",
    description: "Returns Prometheus-sourced CoreDNS time-series and stat card data",
  })
  @ApiQuery({ name: "interval", required: false, enum: ["5m", "15m", "30m", "3h", "6h", "12h", "24h", "7d", "30d"] })
  @ApiResponse({ status: 200, description: "CoreDNS metrics" })
  async getCoreDnsMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Query("interval") interval: string = "1h",
  ): Promise<CoreDnsMetricsResponse> {
    return this.queryBus.execute(
      new GetCoreDnsMetricsQuery((user.organizationId || getDefaultOrgId()), undefined, interval),
    );
  }

  /**
   * Agent ingest endpoint — accepts a full ClusterState snapshot from the TFO Agent.
   * Authenticated via API key (TfoApiKeyGuard) instead of JWT.
   */
  @Post("clusters/:id/sync")
  @SkipJwt()
  @UseGuards(TfoApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Sync Cluster State from TFO Agent" })
  @ApiParam({ name: "id", description: "Cluster ID (UUID)" })
  @ApiBody({
    description: "Full cluster state snapshot from the TFO Agent",
    schema: {
      type: "object",
      properties: {
        nodes: { type: "array", description: "Array of node state objects", items: { type: "object" } },
        pods: { type: "array", description: "Array of pod state objects", items: { type: "object" } },
        namespaces: { type: "array", description: "Array of namespace state objects", items: { type: "object" } },
        deployments: { type: "array", description: "Array of deployment state objects", items: { type: "object" } },
        pvs: { type: "array", description: "Array of PersistentVolume objects", items: { type: "object" } },
        pvcs: { type: "array", description: "Array of PersistentVolumeClaim objects", items: { type: "object" } },
        statefulsets: { type: "array", description: "Array of StatefulSet objects", items: { type: "object" } },
        daemonsets: { type: "array", description: "Array of DaemonSet objects", items: { type: "object" } },
        replicasets: { type: "array", description: "Array of ReplicaSet objects", items: { type: "object" } },
        jobs: { type: "array", description: "Array of Job objects", items: { type: "object" } },
        cronjobs: { type: "array", description: "Array of CronJob objects", items: { type: "object" } },
        services: { type: "array", description: "Array of Service objects", items: { type: "object" } },
        events: { type: "array", description: "Array of Event objects", items: { type: "object" } },
        network_stats: { type: "array", description: "Namespace network stats (from Kubelet summary)", items: { type: "object" } },
        pod_logs: { type: "array", description: "Pod log entries (from KUBERNETES-POD-LOGS collector)", items: { type: "object" } },
      },
    },
    required: false,
  })
  @ApiResponse({ status: 200, description: "State accepted", schema: { properties: { accepted: { type: "boolean" } } } })
  @ApiResponse({ status: 401, description: "Invalid API key" })
  @ApiResponse({ status: 404, description: "Cluster not found" })
  async syncClusterState(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: any,
    @Body() dto: any,
  ): Promise<{ accepted: boolean }> {
    await this.commandBus.execute(
      new SyncClusterStateCommand(
        id,
        req.apiKey.organizationId,
        req.apiKey.workspaceId,
        undefined,
        dto,
      ),
    );
    return { accepted: true };
  }

  /**
   * Unified K8s log viewer — query log lines from the kubernetes_pod_logs ClickHouse table.
   *
   * Filter combinations:
   *   No filter     → all logs for the cluster
   *   namespace     → logs from all pods in that namespace
   *   pod           → logs from a specific pod
   *   container     → logs from a specific container (typically used with pod)
   *   node          → logs from all pods scheduled on that node
   *   deployment    → logs from all pods belonging to a deployment
   *   search        → full-text filter on log_line content
   */
  @Get("clusters/:id/logs")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({
    summary: "Get Kubernetes Cluster Logs",
    description:
      "Query pod log lines from ClickHouse. Supports filtering by namespace, pod, container, node, deployment, or full-text search. Covers logs ingested from Cluster, Namespace, Node, Deployment, Pod, and PV-mounted pod scopes.",
  })
  @ApiParam({ name: "id", description: "Cluster ID" })
  @ApiQuery({ name: "namespace", required: false, type: String, description: "Filter by namespace" })
  @ApiQuery({ name: "pod", required: false, type: String, description: "Filter by pod name" })
  @ApiQuery({ name: "container", required: false, type: String, description: "Filter by container name" })
  @ApiQuery({ name: "node", required: false, type: String, description: "Filter by node name" })
  @ApiQuery({ name: "deployment", required: false, type: String, description: "Filter by deployment name" })
  @ApiQuery({ name: "search", required: false, type: String, description: "Full-text search within log lines" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO8601), default: now-1h" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO8601), default: now" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Max lines to return (default: 500, max: 5000)" })
  @ApiResponse({ status: 200, type: PodLogsResponseDto })
  async getClusterLogs(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("namespace") namespace?: string,
    @Query("pod") pod?: string,
    @Query("container") container?: string,
    @Query("node") node?: string,
    @Query("deployment") deployment?: string,
    @Query("search") search?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit: number = 500,
  ): Promise<PodLogsResponseDto> {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from ? new Date(from) : new Date(toDate.getTime() - 60 * 60 * 1000);
    return this.queryBus.execute(
      new GetPodLogsQuery(
        id,
        (user.organizationId || getDefaultOrgId()),
        fromDate,
        toDate,
        +limit,
        namespace,
        pod,
        container,
        node,
        deployment,
        search,
      ),
    );
  }

  // ── Detail/Describe endpoints ────────────────────────────────────────────

  @Get("clusters/:clusterId/pods/:podId")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Pod Detail (describe)" })
  @ApiParam({ name: "clusterId", description: "Cluster UUID" })
  @ApiParam({ name: "podId", description: "Pod UUID" })
  @ApiResponse({ status: 200, description: "Pod describe-level detail with events" })
  async getPodDetail(
    @Req() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Param("podId", ParseUUIDPipe) podId: string,
  ) {
    return this.queryBus.execute(
      new GetPodDetailQuery(clusterId, podId, req.user.organizationId),
    );
  }

  @Get("clusters/:clusterId/nodes/:nodeId")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Node Detail (describe)" })
  @ApiParam({ name: "clusterId", description: "Cluster UUID" })
  @ApiParam({ name: "nodeId", description: "Node UUID" })
  @ApiResponse({ status: 200, description: "Node describe-level detail with events" })
  async getNodeDetail(
    @Req() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Param("nodeId", ParseUUIDPipe) nodeId: string,
  ) {
    return this.queryBus.execute(
      new GetNodeDetailQuery(clusterId, nodeId, req.user.organizationId),
    );
  }
}
