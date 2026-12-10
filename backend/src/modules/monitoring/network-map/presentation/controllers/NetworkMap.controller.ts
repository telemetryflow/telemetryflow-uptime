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
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { IsArray } from "class-validator";
import {
  SnmpDeviceConfigEntity,
  SnmpVersion,
  SnmpAuthProtocol,
  SnmpPrivProtocol,
  SnmpSecurityLevel,
} from "../../infrastructure/persistence/entities/SnmpDeviceConfig.entity";
import { SnmpDiscoveryService } from "../../infrastructure/services/SnmpDiscoveryService";
import {
  EbpfIngestionService,
  EbpfFlowDto,
  EbpfDnsDto,
} from "../../infrastructure/services/EbpfIngestionService";
import { InterfaceMetricsIngestionService } from "../../infrastructure/services/InterfaceMetricsIngestionService";
import { InterfaceMetricsIngestionDto } from "../dto/InterfaceMetrics.dto";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TrafficIngestionService } from "@/modules/monitoring/kubernetes/traffic/infrastructure/services/TrafficIngestionService";
import {
  CreateNodeCommand,
  UpdateNodeCommand,
  DeleteNodeCommand,
  CreateConnectionCommand,
  DeleteConnectionCommand,
} from "../../application/commands";
import {
  GetNodeQuery,
  ListNodesQuery,
  GetNodeConnectionsQuery,
  GetNetworkTopologyQuery as LocalGetNetworkTopologyQuery,
  GetNetworkFlowsQuery,
  GetDnsQueriesQuery,
  GetNetworkPathsQuery,
  GetNodeTrafficQuery,
  GetTopologyGraphQuery,
} from "../../application/queries";
import {
  NodeType,
  NetworkNodeStatus,
} from "../../domain/aggregates/NetworkNode";
import {
  ConnectionType,
  ConnectionStatus,
} from "../../domain/aggregates/NetworkConnection";

// ── Request DTOs ──────────────────────────────────────────────────────────────

export class CreateNodeDto {
  name: string;
  type: NodeType;
  ipAddress?: string;
  hostname?: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region?: string;
  zone?: string;
  provider?: string;
  isExternal?: boolean;
  countryCode?: string;
  cloudProvider?: string;
  asn?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export class UpdateNodeDto {
  name?: string;
  type?: NodeType;
  ipAddress?: string;
  hostname?: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region?: string;
  zone?: string;
  provider?: string;
  isExternal?: boolean;
  countryCode?: string;
  cloudProvider?: string;
  asn?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export class CreateConnectionDto {
  sourceNodeId: string;
  targetNodeId: string;
  type: ConnectionType;
  sourcePort?: number;
  targetPort?: number;
  protocol?: string;
  metadata?: Record<string, unknown>;
}

// ── Response DTOs ─────────────────────────────────────────────────────────────

export class NodeResponseDto {
  id: string;
  name: string;
  type: NodeType;
  status: NetworkNodeStatus;
  ipAddress?: string;
  hostname?: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region?: string;
  zone?: string;
  provider?: string;
  isExternal?: boolean;
  countryCode?: string;
  cloudProvider?: string;
  asn?: string;
  discoveredFrom?: string;
  lastSeenAt?: Date;
  tags: string[];
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class ConnectionResponseDto {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  type: ConnectionType;
  status: ConnectionStatus;
  sourcePort?: number;
  targetPort?: number;
  protocol?: string;
  bandwidth?: number;
  latency?: number;
  packetLoss?: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class NetworkMapResponseDto {
  nodes: NodeResponseDto[];
  connections: ConnectionResponseDto[];
}

// ── SNMP config DTOs ──────────────────────────────────────────────────────────

export class CreateSnmpConfigDto {
  nodeId: string;
  version: SnmpVersion;
  host: string;
  port?: number;
  community?: string;
  securityName?: string;
  authProtocol?: SnmpAuthProtocol;
  authKey?: string;
  privProtocol?: SnmpPrivProtocol;
  privKey?: string;
  securityLevel?: SnmpSecurityLevel;
  pollIntervalSec?: number;
  enabled?: boolean;
  customOids?: Record<string, string>;
}

export class UpdateSnmpConfigDto {
  version?: SnmpVersion;
  host?: string;
  port?: number;
  community?: string;
  securityName?: string;
  authProtocol?: SnmpAuthProtocol;
  authKey?: string;
  privProtocol?: SnmpPrivProtocol;
  privKey?: string;
  securityLevel?: SnmpSecurityLevel;
  pollIntervalSec?: number;
  enabled?: boolean;
  customOids?: Record<string, string>;
}

// ── eBPF ingestion DTOs ───────────────────────────────────────────────────────
// The global ValidationPipe (whitelist:true) STRIPS undecorated properties, so
// without @IsArray these arrays arrived empty and ingestion silently no-op'd.
// @IsArray keeps the batch; elements pass through as-is (trusted agent payload).

export class EbpfFlowsIngestionDto {
  @IsArray()
  flows: EbpfFlowDto[];
}

export class EbpfDnsIngestionDto {
  @IsArray()
  records: EbpfDnsDto[];
}

@ApiTags("Network Map")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("monitoring/network-map")
export class NetworkMapController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @InjectRepository(SnmpDeviceConfigEntity)
    private readonly snmpConfigRepo: Repository<SnmpDeviceConfigEntity>,
    private readonly snmpDiscovery: SnmpDiscoveryService,
    private readonly ebpfIngestion: EbpfIngestionService,
    private readonly interfaceMetricsIngestion: InterfaceMetricsIngestionService,
    private readonly clickHouseService: ClickHouseService,
    private readonly trafficIngestion: TrafficIngestionService,
  ) {}

  // ── Topology ───────────────────────────────────────────────────────────────

  @Get()
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary:
      "Get complete network map (topology from VMs, K8s, Agents + OTEL discovery)",
  })
  @ApiQuery({ name: "cluster", required: false })
  @ApiQuery({ name: "namespace", required: false })
  @ApiResponse({
    status: 200,
    description: "Network topology with nodes and connections",
  })
  async getNetworkMap(
    @Request() req: any,
    @Query("cluster") cluster?: string,
    @Query("namespace") namespace?: string,
  ): Promise<NetworkMapResponseDto> {
    if (!req.user?.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    return this.queryBus.execute(
      new LocalGetNetworkTopologyQuery(
        req.user.organizationId,
        undefined,
        cluster,
        namespace,
      ),
    );
  }

  @Get("topology")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary: "Get network topology with optional depth and cluster filter",
  })
  @ApiQuery({ name: "depth", required: false, type: "number" })
  @ApiQuery({ name: "cluster", required: false })
  async getTopology(
    @Request() req: any,
    @Query("depth") depth?: number,
    @Query("cluster") cluster?: string,
  ): Promise<any> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new LocalGetNetworkTopologyQuery(req.user.organizationId, depth, cluster),
    );
  }

  @Get("topology/graph")
  @RequirePermissions("monitoring:network:topology:read")
  @ApiOperation({
    summary:
      "Get the L2/L3 discovered topology graph (nodes + bi-temporal edges) " +
      "for TfoNodeGraph, enriched with interface utilization. Real data only.",
  })
  @ApiQuery({ name: "asOf", required: false, description: "ISO timestamp to replay as-of" })
  @ApiResponse({ status: 200, description: "Topology graph { nodes, edges, meta }" })
  async getTopologyGraph(
    @Request() req: any,
    @Query("asOf") asOf?: string,
  ): Promise<any> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetTopologyGraphQuery(req.user.organizationId, asOf),
    );
  }

  // ── Nodes ──────────────────────────────────────────────────────────────────

  @Get("nodes")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "List all network nodes" })
  @ApiQuery({ name: "type", required: false, enum: NodeType })
  @ApiQuery({ name: "status", required: false, enum: NetworkNodeStatus })
  @ApiQuery({ name: "cluster", required: false })
  async listNodes(
    @Request() req: any,
    @Query("type") type?: NodeType,
    @Query("status") status?: NetworkNodeStatus,
    @Query("cluster") cluster?: string,
  ): Promise<NodeResponseDto[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new ListNodesQuery(req.user.organizationId, type, status, cluster),
    );
  }

  @Get("nodes/:id")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "Get node by ID" })
  @ApiParam({ name: "id", type: "string" })
  async getNode(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<NodeResponseDto> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(new GetNodeQuery(id, req.user.organizationId));
  }

  @Post("nodes")
  @RequirePermissions("monitoring:network-map:write")
  @ApiOperation({ summary: "Manually create network node" })
  async createNode(
    @Request() req: any,
    @Body() dto: CreateNodeDto,
  ): Promise<NodeResponseDto> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.commandBus.execute(
      new CreateNodeCommand(
        req.user.organizationId,
        dto.name,
        dto.type,
        dto.ipAddress,
        dto.hostname,
        dto.port,
        dto.namespace,
        dto.cluster,
        dto.region,
        dto.zone,
        undefined,
        dto.tags,
        dto.metadata,
      ),
    );
  }

  @Put("nodes/:id")
  @RequirePermissions("monitoring:network-map:write")
  @ApiOperation({ summary: "Update network node" })
  @ApiParam({ name: "id", type: "string" })
  async updateNode(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateNodeDto,
  ): Promise<NodeResponseDto> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.commandBus.execute(
      new UpdateNodeCommand(
        id,
        req.user.organizationId,
        dto.name,
        dto.type,
        dto.ipAddress,
        dto.hostname,
        dto.port,
        dto.namespace,
        dto.cluster,
        dto.region,
        dto.zone,
        undefined,
        dto.tags,
        dto.metadata,
      ),
    );
  }

  @Delete("nodes/:id")
  @RequirePermissions("monitoring:network-map:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete network node" })
  @ApiParam({ name: "id", type: "string" })
  async deleteNode(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.commandBus.execute(
      new DeleteNodeCommand(id, req.user.organizationId),
    );
  }

  @Get("nodes/:id/connections")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "Get connections for a specific node" })
  @ApiParam({ name: "id", type: "string" })
  async getNodeConnections(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<ConnectionResponseDto[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetNodeConnectionsQuery(id, req.user.organizationId),
    );
  }

  @Get("nodes/:id/traffic")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary: "Get time-series traffic metrics for a node from ClickHouse",
  })
  @ApiParam({ name: "id", type: "string" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "ISO8601 start time",
  })
  @ApiQuery({ name: "to", required: false, description: "ISO8601 end time" })
  @ApiResponse({ status: 200, description: "Node traffic metrics time series" })
  async getNodeTraffic(
    @Request() req: any,
    @Param("id") id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<any> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetNodeTrafficQuery(
        id,
        req.user.organizationId,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
      ),
    );
  }

  // ── Connections ────────────────────────────────────────────────────────────

  @Post("connections")
  @RequirePermissions("monitoring:network-map:write")
  @ApiOperation({ summary: "Create network connection" })
  async createConnection(
    @Request() req: any,
    @Body() dto: CreateConnectionDto,
  ): Promise<ConnectionResponseDto> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.commandBus.execute(
      new CreateConnectionCommand(
        req.user.organizationId,
        dto.sourceNodeId,
        dto.targetNodeId,
        dto.type,
        dto.sourcePort,
        dto.targetPort,
        dto.protocol,
        undefined,
        dto.metadata,
      ),
    );
  }

  @Delete("connections/:id")
  @RequirePermissions("monitoring:network-map:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete connection" })
  @ApiParam({ name: "id", type: "string" })
  async deleteConnection(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.commandBus.execute(
      new DeleteConnectionCommand(id, req.user.organizationId),
    );
  }

  // ── Flows — ClickHouse analytics ───────────────────────────────────────────

  @Get("flows")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary:
      "Get network flow analytics from ClickHouse (client↔server pair aggregation)",
  })
  @ApiQuery({ name: "from", required: false })
  @ApiQuery({ name: "to", required: false })
  @ApiQuery({ name: "clientService", required: false })
  @ApiQuery({ name: "serverService", required: false })
  @ApiQuery({ name: "isExternal", required: false, type: "boolean" })
  @ApiQuery({ name: "limit", required: false, type: "number" })
  @ApiResponse({ status: 200, description: "Network flow analytics data" })
  async getFlows(
    @Request() req: any,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("clientService") clientService?: string,
    @Query("serverService") serverService?: string,
    @Query("isExternal") isExternal?: string,
    @Query("limit") limit?: number,
  ): Promise<any[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetNetworkFlowsQuery(
        req.user.organizationId,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
        clientService,
        serverService,
        isExternal !== undefined ? isExternal === "true" : undefined,
        limit ? Number(limit) : 200,
      ),
    );
  }

  // ── DNS — ClickHouse ───────────────────────────────────────────────────────

  @Get("dns")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "Get DNS query observations from ClickHouse" })
  @ApiQuery({ name: "from", required: false })
  @ApiQuery({ name: "to", required: false })
  @ApiQuery({ name: "clientService", required: false })
  @ApiQuery({ name: "queryType", required: false })
  @ApiQuery({ name: "responseCode", required: false })
  @ApiQuery({ name: "limit", required: false, type: "number" })
  @ApiResponse({ status: 200, description: "DNS query records" })
  async getDnsQueries(
    @Request() req: any,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("clientService") clientService?: string,
    @Query("queryType") queryType?: string,
    @Query("responseCode") responseCode?: string,
    @Query("limit") limit?: number,
  ): Promise<any[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetDnsQueriesQuery(
        req.user.organizationId,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
        clientService,
        queryType,
        responseCode,
        limit ? Number(limit) : 200,
      ),
    );
  }

  // ── Network Paths — traceroute ─────────────────────────────────────────────

  @Get("paths")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary: "Get network path records with hop-by-hop traceroute data",
  })
  @ApiQuery({ name: "sourceIp", required: false })
  @ApiQuery({ name: "destinationIp", required: false })
  @ApiResponse({
    status: 200,
    description: "Network path records with hops and reachability timeline",
  })
  async getNetworkPaths(
    @Request() req: any,
    @Query("sourceIp") sourceIp?: string,
    @Query("destinationIp") destinationIp?: string,
  ): Promise<any[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.queryBus.execute(
      new GetNetworkPathsQuery(
        req.user.organizationId,
        sourceIp,
        destinationIp,
      ),
    );
  }

  // ── SNMP Device Configuration ───────────────────────────────────────────

  @Get("snmp/configs")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "List SNMP polling configs for all nodes" })
  @ApiResponse({ status: 200, description: "SNMP device configs" })
  async listSnmpConfigs(
    @Request() req: any,
  ): Promise<SnmpDeviceConfigEntity[]> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    return this.snmpConfigRepo.find({
      where: { organizationId: req.user.organizationId },
      relations: ["node"],
    });
  }

  @Get("snmp/configs/:id")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({ summary: "Get SNMP config by ID" })
  @ApiParam({ name: "id", type: "string" })
  async getSnmpConfig(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<SnmpDeviceConfigEntity> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    const cfg = await this.snmpConfigRepo.findOne({
      where: { id, organizationId: req.user.organizationId },
      relations: ["node"],
    });
    if (!cfg) throw new BadRequestException("SNMP config not found");
    return cfg;
  }

  @Post("snmp/configs")
  @RequirePermissions("monitoring:network-map:write")
  @ApiOperation({ summary: "Create SNMP polling config for a node" })
  @ApiResponse({ status: 201, description: "SNMP config created" })
  async createSnmpConfig(
    @Request() req: any,
    @Body() dto: CreateSnmpConfigDto,
  ): Promise<SnmpDeviceConfigEntity> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    const cfg = this.snmpConfigRepo.create({
      ...dto,
      organizationId: req.user.organizationId,
      port: dto.port ?? 161,
      pollIntervalSec: dto.pollIntervalSec ?? 60,
      enabled: dto.enabled ?? true,
    });
    return this.snmpConfigRepo.save(cfg);
  }

  @Put("snmp/configs/:id")
  @RequirePermissions("monitoring:network-map:write")
  @ApiOperation({ summary: "Update SNMP polling config" })
  @ApiParam({ name: "id", type: "string" })
  async updateSnmpConfig(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateSnmpConfigDto,
  ): Promise<SnmpDeviceConfigEntity> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.snmpConfigRepo.update(
      { id, organizationId: req.user.organizationId },
      dto,
    );
    return this.snmpConfigRepo.findOne({ where: { id } });
  }

  @Delete("snmp/configs/:id")
  @RequirePermissions("monitoring:network-map:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete SNMP polling config" })
  @ApiParam({ name: "id", type: "string" })
  async deleteSnmpConfig(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.snmpConfigRepo.delete({
      id,
      organizationId: req.user.organizationId,
    });
  }

  @Post("snmp/configs/:id/poll")
  @RequirePermissions("monitoring:network-map:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Trigger an immediate SNMP poll for this device" })
  @ApiParam({ name: "id", type: "string" })
  async triggerSnmpPoll(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    const cfg = await this.snmpConfigRepo.findOne({
      where: { id, organizationId: req.user.organizationId },
    });
    if (!cfg) throw new BadRequestException("SNMP config not found");
    await this.snmpDiscovery.pollDevice(cfg);
  }

  // ── eBPF Ingestion (called by TelemetryFlow Agent) ─────────────────────

  @Post("ebpf/flows")
  @RequirePermissions("monitoring:network-map:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Ingest eBPF-captured network flows from TelemetryFlow Agent",
    description:
      "The agent's eBPF program captures TCP/UDP flows at kernel level and " +
      "batches them here. Data is written to ClickHouse and auto-discovers topology.",
  })
  @ApiResponse({ status: 204, description: "Flows ingested" })
  async ingestEbpfFlows(
    @Request() req: any,
    @Body() dto: EbpfFlowsIngestionDto,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.ebpfIngestion.ingestFlows(
      req.user.organizationId,
      dto.flows ?? [],
    );
  }

  @Post("ebpf/dns")
  @RequirePermissions("monitoring:network-map:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Ingest eBPF-captured DNS observations from TelemetryFlow Agent",
    description:
      "The agent captures DNS queries/responses at kernel level and batches " +
      "them here. Data is written to ClickHouse network_map_dns_queries table.",
  })
  @ApiResponse({ status: 204, description: "DNS records ingested" })
  async ingestEbpfDns(
    @Request() req: any,
    @Body() dto: EbpfDnsIngestionDto,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.ebpfIngestion.ingestDns(
      req.user.organizationId,
      dto.records ?? [],
    );
  }

  @Post("snmp/interface-metrics")
  @RequirePermissions("monitoring:network-map:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Ingest SNMP interface metrics (IF-MIB) from TelemetryFlow Agent",
    description:
      "The agent's snmp/ collector polls IF-MIB counters, computes utilization " +
      "from consecutive deltas + interface speed, and batches samples here. " +
      "Written to ClickHouse db_network_interface_metrics (real data only).",
  })
  @ApiResponse({ status: 204, description: "Interface metrics ingested" })
  async ingestInterfaceMetrics(
    @Request() req: any,
    @Body() dto: InterfaceMetricsIngestionDto,
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");
    await this.interfaceMetricsIngestion.ingest(
      req.user.organizationId,
      dto.samples ?? [],
      req.user.workspaceId,
    );
  }

  // ── Kubernetes Network Flows (pod-to-pod, Hubble-aligned) ─────────────

  @Post("k8s/flows")
  @RequirePermissions("monitoring:network-map:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Ingest Kubernetes pod-to-pod network flows",
    description:
      "Receives pod-level network flow data from TelemetryFlow Agent eBPF collector " +
      "or Cilium Hubble integration. Data written to kubernetes_network_flows ClickHouse table " +
      "for topology enrichment and traffic analysis.",
  })
  @ApiResponse({ status: 204, description: "K8S flows ingested" })
  async ingestK8sFlows(
    @Request() req: any,
    @Body()
    dto: {
      cluster_id: string;
      flows: Array<{
        timestamp: string;
        source_namespace: string;
        source_pod: string;
        source_ip: string;
        source_port: number;
        source_labels?: Record<string, string>;
        target_namespace: string;
        target_pod: string;
        target_ip: string;
        target_port: number;
        target_labels?: Record<string, string>;
        target_service?: string;
        protocol?: string;
        direction?: string;
        verdict?: string;
        bytes_sent?: number;
        bytes_received?: number;
        packets_sent?: number;
        packets_received?: number;
        retransmits?: number;
        rtt_ms?: number;
        http_status_code?: number;
        dns_query?: string;
        is_external?: boolean;
      }>;
    },
  ): Promise<void> {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");

    const records = (dto.flows ?? []).map((f) => ({
      timestamp: f.timestamp || new Date().toISOString(),
      cluster_id: dto.cluster_id,
      source_namespace: f.source_namespace || "",
      source_pod: f.source_pod || "",
      source_ip: f.source_ip || "",
      source_port: f.source_port || 0,
      source_labels: f.source_labels || {},
      target_namespace: f.target_namespace || "",
      target_pod: f.target_pod || "",
      target_ip: f.target_ip || "",
      target_port: f.target_port || 0,
      target_labels: f.target_labels || {},
      target_service: f.target_service || "",
      protocol: f.protocol || "TCP",
      direction: f.direction || "EGRESS",
      verdict: f.verdict || "FORWARDED",
      bytes_sent: f.bytes_sent || 0,
      bytes_received: f.bytes_received || 0,
      packets_sent: f.packets_sent || 0,
      packets_received: f.packets_received || 0,
      retransmits: f.retransmits || 0,
      rtt_ms: f.rtt_ms || 0,
      http_status_code: f.http_status_code || 0,
      dns_query: f.dns_query || "",
      is_external: f.is_external ? 1 : 0,
      organization_id: req.user.organizationId,
      workspace_id: "",
      tenant_id: "",
    }));

    if (records.length > 0) {
      const client = this.clickHouseService.getClient();
      const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
      await client.insert({
        table: `${db}.kubernetes_network_flows`,
        values: records,
        format: "JSONEachRow",
      });
    }

    // Fan-out: the same agent flows also feed the K8s Traffic module tables
    // (db_k8s_traffic_flows*) that power Service Traffic Map + Traffic Analysis,
    // which otherwise have no producer. Non-blocking — a failure here never
    // fails the network-map ingest.
    try {
      const flows = (dto.flows ?? []).map((f) => {
        const l7 = f.dns_query
          ? "DNS"
          : f.http_status_code
            ? "HTTP"
            : "";
        return {
          timestamp: f.timestamp || new Date().toISOString(),
          source: "hubble", // eBPF/Hubble-aligned agent flow source
          sourceWorkload: f.source_pod || "",
          sourceNamespace: f.source_namespace || "",
          destWorkload: f.target_service || f.target_pod || "",
          destNamespace: f.target_namespace || "",
          protocol: f.protocol || "TCP",
          port: f.target_port || 0,
          l7Protocol: l7,
          httpStatus: f.http_status_code || 0,
          bytesSent: f.bytes_sent || 0,
          bytesRecv: f.bytes_received || 0,
          packets: (f.packets_sent || 0) + (f.packets_received || 0),
          // TrafficFlowRepository matches verdict/dropReason in lowercase.
          verdict: (f.verdict || "forwarded").toLowerCase(),
          latencyMs: f.rtt_ms || 0,
          dnsQuery: f.dns_query || "",
        };
      });
      if (flows.length > 0) {
        await this.trafficIngestion.ingestFlows(
          req.user.organizationId,
          dto.cluster_id,
          req.user.tenantId || "",
          flows,
        );
      }
    } catch (err) {
      // best-effort fan-out; primary ingest already succeeded
      void err;
    }
  }

  // ── K8S Cross-Namespace Traffic Query ──────────────────────────────────

  @Get("k8s/flows")
  @RequirePermissions("monitoring:network-map:read")
  @ApiOperation({
    summary: "Query K8S network flows with cross-namespace traffic breakdown",
    description:
      "Queries kubernetes_network_flows ClickHouse table for pod-to-pod traffic analytics. " +
      "Supports filtering by cluster, namespace, time range, and grouping by source/target namespace.",
  })
  @ApiQuery({ name: "clusterId", required: true, type: String })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start epoch ms" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End epoch ms" })
  @ApiQuery({ name: "sourceNamespace", required: false, type: String })
  @ApiQuery({ name: "targetNamespace", required: false, type: String })
  @ApiQuery({ name: "verdict", required: false, type: String, description: "FORWARDED, DROPPED, AUDIT" })
  @ApiQuery({ name: "groupBy", required: false, type: String, description: "namespace, pod, service, protocol" })
  @ApiResponse({ status: 200, description: "Flow analytics results" })
  async queryK8sFlows(
    @Request() req: any,
    @Query("clusterId") clusterId: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("sourceNamespace") sourceNamespace?: string,
    @Query("targetNamespace") targetNamespace?: string,
    @Query("verdict") verdict?: string,
    @Query("groupBy") groupBy?: string,
  ) {
    if (!req.user?.organizationId)
      throw new BadRequestException("User must belong to an organization");

    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const client = this.clickHouseService.getClient();

    const startMs = from ? Number(from) : Date.now() - 3600000;
    const endMs = to ? Number(to) : Date.now();

    const queryParams: Record<string, string | number> = {
      organizationId: req.user.organizationId,
      clusterId,
      startMs,
      endMs,
    };

    const conditions = [
      `organization_id = {organizationId:String}`,
      `cluster_id = {clusterId:String}`,
      `timestamp >= fromUnixTimestamp64Milli({startMs:Int64})`,
      `timestamp <= fromUnixTimestamp64Milli({endMs:Int64})`,
    ];

    if (sourceNamespace) {
      conditions.push(`source_namespace = {sourceNamespace:String}`);
      queryParams.sourceNamespace = sourceNamespace;
    }
    if (targetNamespace) {
      conditions.push(`target_namespace = {targetNamespace:String}`);
      queryParams.targetNamespace = targetNamespace;
    }
    if (verdict) {
      conditions.push(`verdict = {verdict:String}`);
      queryParams.verdict = verdict;
    }

    const groupCol = groupBy === "pod" ? "source_pod, target_pod"
      : groupBy === "service" ? "target_service"
      : groupBy === "protocol" ? "protocol"
      : "source_namespace, target_namespace";

    const sql = `
      SELECT
        ${groupCol},
        verdict,
        sum(bytes_sent) AS total_bytes_sent,
        sum(bytes_received) AS total_bytes_received,
        sum(packets_sent) AS total_packets,
        avg(rtt_ms) AS avg_rtt_ms,
        sum(retransmits) AS total_retransmits,
        count() AS flow_count
      FROM ${db}.kubernetes_network_flows
      WHERE ${conditions.join(" AND ")}
      GROUP BY ${groupCol}, verdict
      ORDER BY total_bytes_sent DESC
      LIMIT 100
    `;

    const result = await client.query({
      query: sql,
      query_params: queryParams,
      format: "JSONEachRow",
    });
    const rows = await result.json();

    return {
      flows: rows,
      timeRange: { start: startMs, end: endMs },
      total: (rows as any[]).length,
    };
  }
}
