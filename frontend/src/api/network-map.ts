/**
 * Network Map API client
 * Manages network topology visualization with nodes, connections, and topology views
 * Uses collectorClient for real HTTP calls with config.useMock branching
 */

import { collectorClient } from "./collector";
import { config } from "@/config";

// ==================== TYPES ====================
// Note: Types are also available in @/types/network-map.ts

export type NodeType =
  | "server"
  | "container"
  | "pod"
  | "vm"
  | "router"
  | "switch"
  | "firewall"
  | "load_balancer"
  | "database"
  | "cache"
  | "cdn"
  | "dns"
  | "gateway"
  | "external"
  // K8S resource types
  | "service"
  | "ingress"
  | "namespace"
  | "deployment"
  | "queue";
export type NodeStatus =
  | "healthy"
  | "degraded"
  | "down"
  | "maintenance"
  | "unknown";
// Topology handler returns: active/degraded/down/idle
// Connection entity returns: established/listening/closed/failed/degraded
export type ConnectionStatus =
  | "active"
  | "degraded"
  | "down"
  | "idle"
  | "established"
  | "listening"
  | "closed"
  | "failed";
export type ConnectionProtocol =
  | "tcp"
  | "udp"
  | "http"
  | "https"
  | "grpc"
  | "dns"
  | "icmp";

export interface NetworkNode {
  id: string;
  name: string;
  type: NodeType;
  status: NodeStatus;
  ipAddress: string;
  hostname: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region: string;
  zone: string;
  provider: string;
  // External enrichment fields (set by NetworkDiscoveryService)
  isExternal?: boolean;
  countryCode?: string;
  cloudProvider?: string;
  asn?: string;
  discoveredFrom?: string;
  lastSeenAt?: string;
  metadata: Record<string, unknown>;
  // metrics is included in topology response (from VMs/K8s/Agents), optional elsewhere
  metrics?: NodeMetrics;
  tags: string[];
  // K8S resource fields (from topology handler)
  kubernetesResourceType?: string;
  kubernetesId?: string;
  kubernetesClusterName?: string;
  kubernetesNamespace?: string;
  podIP?: string;
  serviceClusterIP?: string;
  kubernetesLabels?: Record<string, string>;
  // topology response fields
  parentId?: string | null;
  positionX?: number | null;
  positionY?: number | null;
  createdAt: number | string;
  updatedAt: number | string;
  lastCheckedAt?: number | string;
}

export interface NodeMetrics {
  cpuUsage: number;
  memoryUsage: number;
  networkIn: number;
  networkOut: number;
  latency: number;
  packetLoss: number;
  connections: number;
  uptime: number;
}

export interface NetworkConnection {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  status: ConnectionStatus;
  protocol: ConnectionProtocol;
  port: number;
  latency: number;
  bandwidth: number;
  throughput: number;
  packetLoss: number;
  encrypted: boolean;
  bidirectional: boolean;
  metadata: Record<string, unknown>;
  createdAt: number;
  lastCheckedAt: number;
}

export interface NetworkTopology {
  nodes: NetworkNode[];
  connections: NetworkConnection[];
  clusters: TopologyCluster[];
  summary: TopologySummary;
  generatedAt: number;
}

export interface TopologyCluster {
  id: string;
  name: string;
  region: string;
  nodeIds: string[];
  status: NodeStatus;
}

export interface TopologySummary {
  totalNodes: number;
  healthyNodes: number;
  degradedNodes: number;
  downNodes: number;
  totalConnections: number;
  activeConnections: number;
  avgLatency: number;
  avgPacketLoss: number;
}

// ── L2/L3 topology graph (NWM-native, from GET /topology/graph) ──────────────
export interface TopologyGraphMetaRow {
  label: string;
  value: string;
}

export interface TopologyGraphNode {
  id: string;
  label: string;
  kind: string;
  status: "healthy" | "degraded" | "down" | "unknown";
  meta: TopologyGraphMetaRow[];
}

export interface TopologyGraphEdge {
  source: string;
  target: string;
  discovery?: string;
  status?: string;
  utilization?: number;
  linkSpeedBps?: number;
  meta: TopologyGraphMetaRow[];
}

export interface TopologyGraphResponse {
  nodes: TopologyGraphNode[];
  edges: TopologyGraphEdge[];
  meta: {
    nodeCount: number;
    edgeCount: number;
    asOf: string | null;
  };
}

export interface CreateNodeRequest {
  name: string;
  type: NodeType;
  ipAddress: string;
  hostname?: string;
  region?: string;
  zone?: string;
  provider?: string;
  metadata?: Record<string, unknown>;
  tags?: string[];
  parentId?: string;
}

export interface UpdateNodeRequest {
  name?: string;
  type?: NodeType;
  ipAddress?: string;
  hostname?: string;
  region?: string;
  zone?: string;
  metadata?: Record<string, unknown>;
  tags?: string[];
  parentId?: string;
  positionX?: number;
  positionY?: number;
}

// ==================== TRAFFIC FLOW TYPES ====================

/** Matches TrafficFlowResponse returned by GetNetworkFlowsHandler */
export interface TrafficFlow {
  id: string;
  client: string;
  clientIp: string;
  clientPort: number;
  server: string;
  serverIp: string;
  serverPort: number;
  protocol: string;
  volumeSent: number; // bytes
  volumeReceived: number;
  packetsSent: number;
  packetsReceived: number;
  retransmits: number;
  avgLatency: number;
  isExternal: boolean;
  countryCode: string;
  cloudProvider: string;
  connectionCount: number;
  timestamp: string;
}

// ==================== DNS TYPES ====================

export type DnsQueryType =
  | "A"
  | "AAAA"
  | "CNAME"
  | "MX"
  | "TXT"
  | "PTR"
  | "SRV";
export type DnsResponseCode = "NOERROR" | "NXDOMAIN" | "SERVFAIL" | "REFUSED";

/** Matches DnsQueryResponse returned by GetDnsQueriesHandler */
export interface DnsRecord {
  id: string;
  /** ISO 8601 string from backend; convert to ms for Date display */
  timestamp: string;
  client: string;
  clientIp: string;
  server: string;
  serverIp: string;
  query: string;
  queryType: DnsQueryType;
  responseCode: DnsResponseCode;
  latency: number;
  /** true when responseCode !== NOERROR (derived on backend as isError) */
  isError: boolean;
  answers: number;
}

// ==================== NETWORK PATH TYPES ====================

export type HopStatus =
  | "reachable"
  | "unreachable"
  | "timeout"
  | "failed"
  | "unknown";

/** Matches NetworkHop from NetworkPath.entity.ts */
export interface NetworkHop {
  id: string;
  index: number;
  label: string;
  ipAddress: string;
  hostname: string;
  type: "source" | "intermediate" | "destination" | "unknown";
  rtt: number;
  ttl: number;
  status: HopStatus;
  packetLoss: number;
  tags: Record<string, string>;
}

/** Matches PathTimepoint from NetworkPath.entity.ts */
export interface PathTimelinePoint {
  timestamp: number;
  latency: number;
  reachable: boolean;
}

/** Matches NetworkPathEntity returned by GetNetworkPathsHandler */
export interface NetworkPathRecord {
  id: string;
  sourceNodeId?: string;
  destinationNodeId?: string;
  sourceLabel: string;
  destinationLabel: string;
  sourceIp: string;
  destinationIp: string;
  hops: NetworkHop[];
  timeline: PathTimelinePoint[];
  latencyMin: number;
  latencyMax: number;
  latencyAvg?: number;
  packetLossPct?: number;
  isActive?: boolean;
  lastCheckedAt?: string;
}

// ==================== NODE TRAFFIC TYPES ====================

/** Matches NodeTrafficResponse from GetNodeTrafficHandler */
export interface NodeTrafficResponse {
  nodeId: string;
  timeRange: { from: string; to: string };
  series: {
    timestamp: string;
    networkIn: number;
    networkOut: number;
    cpuUsage: number;
    memoryUsage: number;
    activeConnections: number;
    requestRate: number;
    errorRate: number;
  }[];
  summary: {
    avgCpuUsage: number;
    avgMemoryUsage: number;
    totalNetworkIn: number;
    totalNetworkOut: number;
    avgActiveConnections: number;
    avgRequestRate: number;
    avgErrorRate: number;
    sampleCount: number;
  };
}

// ==================== SNMP CONFIG TYPES ====================

export type SnmpVersion = 'v1' | 'v2c' | 'v3';
export type SnmpAuthProtocol = 'MD5' | 'SHA' | 'SHA256' | 'SHA512';
export type SnmpPrivProtocol = 'DES' | 'AES' | 'AES256';
export type SnmpSecurityLevel = 'noAuthNoPriv' | 'authNoPriv' | 'authPriv';

export interface SnmpDeviceConfig {
  id: string;
  nodeId: string;
  version: SnmpVersion;
  host: string;
  port: number;
  community?: string;
  securityName?: string;
  authProtocol?: SnmpAuthProtocol;
  privProtocol?: SnmpPrivProtocol;
  securityLevel?: SnmpSecurityLevel;
  pollIntervalSec: number;
  enabled: boolean;
  customOids?: Record<string, string>;
  lastPolledAt?: string;
  lastError?: string;
  consecutiveErrors: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSnmpConfigRequest {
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
}

// ==================== EBPF INGESTION TYPES ====================

export interface EbpfFlowDto {
  clientService: string;
  clientIp: string;
  clientPort: number;
  serverService: string;
  serverIp: string;
  serverPort: number;
  protocol: string;
  bytesSent: number;
  bytesReceived: number;
  packetsSent: number;
  packetsReceived: number;
  retransmits: number;
  rttMs: number;
  isExternal: boolean;
  countryCode?: string;
  cloudProvider?: string;
  durationMs: number;
  timestamp?: string;
  pid?: number;
  processName?: string;
  containerId?: string;
  podName?: string;
  namespace?: string;
}

export interface EbpfDnsDto {
  clientService: string;
  clientIp: string;
  dnsServerName: string;
  dnsServerIp: string;
  query: string;
  queryType: string;
  responseCode: string;
  latencyMs: number;
  answers: number;
  isError: boolean;
  timestamp?: string;
}

// ==================== ENDPOINTS ====================

export const NETWORK_MAP_ENDPOINTS = {
  BASE: "/api/v2/monitoring/network-map",
  NODES: "/api/v2/monitoring/network-map/nodes",
  NODE: (id: string) => `/api/v2/monitoring/network-map/nodes/${id}`,
  NODE_TRAFFIC: (id: string) =>
    `/api/v2/monitoring/network-map/nodes/${id}/traffic`,
  NODE_CONNECTIONS: (id: string) =>
    `/api/v2/monitoring/network-map/nodes/${id}/connections`,
  CONNECTIONS: "/api/v2/monitoring/network-map/connections",
  TOPOLOGY: "/api/v2/monitoring/network-map/topology",
  TOPOLOGY_GRAPH: "/api/v2/monitoring/network-map/topology/graph",
  FLOWS: "/api/v2/monitoring/network-map/flows",
  DNS: "/api/v2/monitoring/network-map/dns",
  PATHS: "/api/v2/monitoring/network-map/paths",
  PATH: (id: string) => `/api/v2/monitoring/network-map/paths/${id}`,
  SNMP_CONFIGS: "/api/v2/monitoring/network-map/snmp/configs",
  SNMP_CONFIG: (id: string) => `/api/v2/monitoring/network-map/snmp/configs/${id}`,
  SNMP_POLL: (id: string) => `/api/v2/monitoring/network-map/snmp/configs/${id}/poll`,
  EBPF_FLOWS: "/api/v2/monitoring/network-map/ebpf/flows",
  EBPF_DNS: "/api/v2/monitoring/network-map/ebpf/dns",
} as const;

// ==================== MOCK DATA ====================

function generateMockNodes(): NetworkNode[] {
  const now = Date.now();

  return [
    // === AWS ap-southeast-3 Region ===
    {
      id: "node-001",
      name: "ALB Primary",
      type: "load_balancer",
      status: "healthy",
      ipAddress: "10.0.1.10",
      hostname: "alb-primary.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: {
        instanceType: "application",
        arn: "arn:aws:elasticloadbalancing:ap-southeast-3:123456789:loadbalancer/app/primary-alb",
      },
      metrics: {
        cpuUsage: 35,
        memoryUsage: 42,
        networkIn: 125000000,
        networkOut: 118000000,
        latency: 2.3,
        packetLoss: 0.01,
        connections: 4500,
        uptime: 99.99,
      },
      tags: ["production", "critical", "frontend"],
      parentId: null,
      positionX: 400,
      positionY: 100,
      createdAt: now - 365 * 24 * 60 * 60 * 1000,
      updatedAt: now - 1 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-002",
      name: "API Server 1",
      type: "server",
      status: "healthy",
      ipAddress: "10.0.2.11",
      hostname: "api-server-1.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: { instanceType: "c6g.xlarge", ami: "ami-0abcdef1234567890" },
      metrics: {
        cpuUsage: 62,
        memoryUsage: 71,
        networkIn: 45000000,
        networkOut: 38000000,
        latency: 8.5,
        packetLoss: 0,
        connections: 1200,
        uptime: 99.95,
      },
      tags: ["production", "api", "backend"],
      parentId: null,
      positionX: 250,
      positionY: 250,
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      updatedAt: now - 2 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-003",
      name: "API Server 2",
      type: "server",
      status: "healthy",
      ipAddress: "10.0.3.12",
      hostname: "api-server-2.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3b",
      provider: "aws",
      metadata: { instanceType: "c6g.xlarge", ami: "ami-0abcdef1234567890" },
      metrics: {
        cpuUsage: 55,
        memoryUsage: 65,
        networkIn: 42000000,
        networkOut: 35000000,
        latency: 9.1,
        packetLoss: 0,
        connections: 1150,
        uptime: 99.97,
      },
      tags: ["production", "api", "backend"],
      parentId: null,
      positionX: 550,
      positionY: 250,
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      updatedAt: now - 2 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-004",
      name: "PostgreSQL Primary",
      type: "database",
      status: "healthy",
      ipAddress: "10.0.4.20",
      hostname: "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: {
        engine: "PostgreSQL 15.4",
        instanceClass: "db.r6g.xlarge",
        multiAZ: true,
        storage: "500GB",
      },
      metrics: {
        cpuUsage: 45,
        memoryUsage: 78,
        networkIn: 25000000,
        networkOut: 18000000,
        latency: 3.2,
        packetLoss: 0,
        connections: 250,
        uptime: 99.99,
      },
      tags: ["production", "critical", "database", "rds"],
      parentId: null,
      positionX: 250,
      positionY: 450,
      createdAt: now - 400 * 24 * 60 * 60 * 1000,
      updatedAt: now - 6 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-005",
      name: "Redis Cache Cluster",
      type: "cache",
      status: "healthy",
      ipAddress: "10.0.4.30",
      hostname: "redis-cluster.xyz.cache.amazonaws.com",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: {
        engine: "Redis 7.0",
        nodeType: "cache.r6g.large",
        numNodes: 3,
      },
      metrics: {
        cpuUsage: 22,
        memoryUsage: 56,
        networkIn: 15000000,
        networkOut: 12000000,
        latency: 0.8,
        packetLoss: 0,
        connections: 800,
        uptime: 99.99,
      },
      tags: ["production", "cache", "elasticache"],
      parentId: null,
      positionX: 550,
      positionY: 450,
      createdAt: now - 350 * 24 * 60 * 60 * 1000,
      updatedAt: now - 4 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-006",
      name: "Core Firewall",
      type: "firewall",
      status: "healthy",
      ipAddress: "10.0.0.1",
      hostname: "fw-core.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: { type: "AWS Network Firewall", ruleGroups: 5 },
      metrics: {
        cpuUsage: 18,
        memoryUsage: 35,
        networkIn: 200000000,
        networkOut: 195000000,
        latency: 0.5,
        packetLoss: 0,
        connections: 12000,
        uptime: 99.999,
      },
      tags: ["production", "critical", "security", "network"],
      parentId: null,
      positionX: 400,
      positionY: 50,
      createdAt: now - 500 * 24 * 60 * 60 * 1000,
      updatedAt: now - 12 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-007",
      name: "OTEL Collector",
      type: "server",
      status: "degraded",
      ipAddress: "10.0.5.10",
      hostname: "otel-collector.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: {
        version: "0.92.0",
        pipelines: ["metrics", "logs", "traces"],
        receivers: ["otlp", "prometheus"],
      },
      metrics: {
        cpuUsage: 82,
        memoryUsage: 88,
        networkIn: 95000000,
        networkOut: 90000000,
        latency: 15.3,
        packetLoss: 0.5,
        connections: 2800,
        uptime: 99.8,
      },
      tags: ["production", "telemetry", "collector"],
      parentId: null,
      positionX: 400,
      positionY: 350,
      createdAt: now - 200 * 24 * 60 * 60 * 1000,
      updatedAt: now - 30 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-008",
      name: "CloudFront CDN",
      type: "cdn",
      status: "healthy",
      ipAddress: "10.0.0.50",
      hostname: "d1234567890.cloudfront.net",
      region: "global",
      zone: "edge",
      provider: "aws",
      metadata: { distributionId: "E1ABCDEF2GHIJK", origins: 2, behaviors: 5 },
      metrics: {
        cpuUsage: 0,
        memoryUsage: 0,
        networkIn: 500000000,
        networkOut: 480000000,
        latency: 12.5,
        packetLoss: 0,
        connections: 25000,
        uptime: 99.99,
      },
      tags: ["production", "cdn", "cloudfront", "global"],
      parentId: null,
      positionX: 400,
      positionY: -50,
      createdAt: now - 400 * 24 * 60 * 60 * 1000,
      updatedAt: now - 2 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 60 * 1000,
    },
    {
      id: "node-009",
      name: "DNS Resolver",
      type: "dns",
      status: "healthy",
      ipAddress: "10.0.0.2",
      hostname: "dns.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: { type: "Route53 Resolver", forwardRules: 8 },
      metrics: {
        cpuUsage: 5,
        memoryUsage: 12,
        networkIn: 5000000,
        networkOut: 4800000,
        latency: 1.1,
        packetLoss: 0,
        connections: 500,
        uptime: 99.999,
      },
      tags: ["production", "dns", "network"],
      parentId: null,
      positionX: 100,
      positionY: 100,
      createdAt: now - 500 * 24 * 60 * 60 * 1000,
      updatedAt: now - 48 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "node-010",
      name: "API Gateway",
      type: "gateway",
      status: "healthy",
      ipAddress: "10.0.1.5",
      hostname: "apigw.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: { type: "Kong Gateway", version: "3.5", routes: 42 },
      metrics: {
        cpuUsage: 28,
        memoryUsage: 45,
        networkIn: 80000000,
        networkOut: 75000000,
        latency: 4.2,
        packetLoss: 0,
        connections: 3500,
        uptime: 99.98,
      },
      tags: ["production", "gateway", "api"],
      parentId: null,
      positionX: 400,
      positionY: 175,
      createdAt: now - 250 * 24 * 60 * 60 * 1000,
      updatedAt: now - 6 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // === Staging ===
    {
      id: "node-011",
      name: "Staging API Server",
      type: "server",
      status: "healthy",
      ipAddress: "10.1.2.11",
      hostname: "api-staging.ap-southeast-3.internal",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: { instanceType: "t3.large", environment: "staging" },
      metrics: {
        cpuUsage: 25,
        memoryUsage: 40,
        networkIn: 5000000,
        networkOut: 4000000,
        latency: 12,
        packetLoss: 0,
        connections: 150,
        uptime: 99.5,
      },
      tags: ["staging", "api"],
      parentId: null,
      positionX: 750,
      positionY: 250,
      createdAt: now - 180 * 24 * 60 * 60 * 1000,
      updatedAt: now - 12 * 60 * 60 * 1000,
      lastCheckedAt: now - 60 * 1000,
    },
    {
      id: "node-012",
      name: "Staging Database",
      type: "database",
      status: "maintenance",
      ipAddress: "10.1.4.20",
      hostname: "pg-staging.cluster-abc.ap-southeast-3.rds.amazonaws.com",
      region: "ap-southeast-3",
      zone: "ap-southeast-3a",
      provider: "aws",
      metadata: {
        engine: "PostgreSQL 15.4",
        instanceClass: "db.t3.medium",
        maintenance: "Scheduled backup in progress",
      },
      metrics: {
        cpuUsage: 90,
        memoryUsage: 85,
        networkIn: 8000000,
        networkOut: 12000000,
        latency: 45,
        packetLoss: 0,
        connections: 25,
        uptime: 98.5,
      },
      tags: ["staging", "database", "maintenance"],
      parentId: null,
      positionX: 750,
      positionY: 450,
      createdAt: now - 180 * 24 * 60 * 60 * 1000,
      updatedAt: now - 1 * 60 * 60 * 1000,
      lastCheckedAt: now - 60 * 1000,
    },
  ];
}

function generateMockConnections(): NetworkConnection[] {
  const now = Date.now();

  return [
    // CDN -> Firewall
    {
      id: "conn-001",
      sourceNodeId: "node-008",
      targetNodeId: "node-006",
      status: "active",
      protocol: "https",
      port: 443,
      latency: 1.5,
      bandwidth: 10000,
      throughput: 4800,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: {},
      createdAt: now - 365 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // Firewall -> ALB
    {
      id: "conn-002",
      sourceNodeId: "node-006",
      targetNodeId: "node-001",
      status: "active",
      protocol: "https",
      port: 443,
      latency: 0.5,
      bandwidth: 10000,
      throughput: 3500,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: {},
      createdAt: now - 365 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // ALB -> API Gateway
    {
      id: "conn-003",
      sourceNodeId: "node-001",
      targetNodeId: "node-010",
      status: "active",
      protocol: "https",
      port: 8443,
      latency: 1.2,
      bandwidth: 10000,
      throughput: 3200,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: {},
      createdAt: now - 250 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Gateway -> API Server 1
    {
      id: "conn-004",
      sourceNodeId: "node-010",
      targetNodeId: "node-002",
      status: "active",
      protocol: "http",
      port: 3000,
      latency: 2.1,
      bandwidth: 5000,
      throughput: 1800,
      packetLoss: 0,
      encrypted: false,
      bidirectional: true,
      metadata: { pool: "backend-pool-a" },
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Gateway -> API Server 2
    {
      id: "conn-005",
      sourceNodeId: "node-010",
      targetNodeId: "node-003",
      status: "active",
      protocol: "http",
      port: 3000,
      latency: 2.3,
      bandwidth: 5000,
      throughput: 1700,
      packetLoss: 0,
      encrypted: false,
      bidirectional: true,
      metadata: { pool: "backend-pool-b" },
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Server 1 -> PostgreSQL
    {
      id: "conn-006",
      sourceNodeId: "node-002",
      targetNodeId: "node-004",
      status: "active",
      protocol: "tcp",
      port: 5432,
      latency: 3.2,
      bandwidth: 2000,
      throughput: 500,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: { poolSize: 20 },
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Server 2 -> PostgreSQL
    {
      id: "conn-007",
      sourceNodeId: "node-003",
      targetNodeId: "node-004",
      status: "active",
      protocol: "tcp",
      port: 5432,
      latency: 3.5,
      bandwidth: 2000,
      throughput: 480,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: { poolSize: 20 },
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Server 1 -> Redis
    {
      id: "conn-008",
      sourceNodeId: "node-002",
      targetNodeId: "node-005",
      status: "active",
      protocol: "tcp",
      port: 6379,
      latency: 0.8,
      bandwidth: 2000,
      throughput: 300,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: {},
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Server 2 -> Redis
    {
      id: "conn-009",
      sourceNodeId: "node-003",
      targetNodeId: "node-005",
      status: "active",
      protocol: "tcp",
      port: 6379,
      latency: 0.9,
      bandwidth: 2000,
      throughput: 280,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: {},
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // API Servers -> OTEL Collector
    {
      id: "conn-010",
      sourceNodeId: "node-002",
      targetNodeId: "node-007",
      status: "degraded",
      protocol: "grpc",
      port: 4317,
      latency: 15.3,
      bandwidth: 1000,
      throughput: 850,
      packetLoss: 0.5,
      encrypted: true,
      bidirectional: false,
      metadata: { protocol: "OTLP/gRPC" },
      createdAt: now - 200 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    {
      id: "conn-011",
      sourceNodeId: "node-003",
      targetNodeId: "node-007",
      status: "degraded",
      protocol: "grpc",
      port: 4317,
      latency: 16.1,
      bandwidth: 1000,
      throughput: 830,
      packetLoss: 0.5,
      encrypted: true,
      bidirectional: false,
      metadata: { protocol: "OTLP/gRPC" },
      createdAt: now - 200 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // DNS resolver connections
    {
      id: "conn-012",
      sourceNodeId: "node-009",
      targetNodeId: "node-001",
      status: "active",
      protocol: "dns",
      port: 53,
      latency: 1.1,
      bandwidth: 100,
      throughput: 50,
      packetLoss: 0,
      encrypted: false,
      bidirectional: true,
      metadata: {},
      createdAt: now - 500 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 30 * 1000,
    },
    // Staging connections
    {
      id: "conn-013",
      sourceNodeId: "node-011",
      targetNodeId: "node-012",
      status: "idle",
      protocol: "tcp",
      port: 5432,
      latency: 45,
      bandwidth: 1000,
      throughput: 50,
      packetLoss: 0,
      encrypted: true,
      bidirectional: true,
      metadata: { environment: "staging" },
      createdAt: now - 180 * 24 * 60 * 60 * 1000,
      lastCheckedAt: now - 60 * 1000,
    },
  ];
}

function generateMockTopology(): NetworkTopology {
  const nodes = generateMockNodes();
  const connections = generateMockConnections();
  const now = Date.now();

  const healthyCount = nodes.filter((n) => n.status === "healthy").length;
  const degradedCount = nodes.filter((n) => n.status === "degraded").length;
  const downCount = nodes.filter((n) => n.status === "down").length;
  const activeConns = connections.filter((c) => c.status === "active").length;
  const avgLatency =
    connections.reduce((sum, c) => sum + c.latency, 0) / connections.length;
  const avgPacketLoss =
    connections.reduce((sum, c) => sum + c.packetLoss, 0) / connections.length;

  return {
    nodes,
    connections,
    clusters: [
      {
        id: "cluster-prod",
        name: "Production (ap-southeast-3)",
        region: "ap-southeast-3",
        nodeIds: nodes
          .filter((n) => n.tags.includes("production"))
          .map((n) => n.id),
        status: degradedCount > 0 ? "degraded" : "healthy",
      },
      {
        id: "cluster-staging",
        name: "Staging (ap-southeast-3)",
        region: "ap-southeast-3",
        nodeIds: nodes
          .filter((n) => n.tags.includes("staging"))
          .map((n) => n.id),
        status: "maintenance",
      },
      {
        id: "cluster-global",
        name: "Global Edge",
        region: "global",
        nodeIds: nodes.filter((n) => n.region === "global").map((n) => n.id),
        status: "healthy",
      },
    ],
    summary: {
      totalNodes: nodes.length,
      healthyNodes: healthyCount,
      degradedNodes: degradedCount,
      downNodes: downCount,
      totalConnections: connections.length,
      activeConnections: activeConns,
      avgLatency: Math.round(avgLatency * 100) / 100,
      avgPacketLoss: Math.round(avgPacketLoss * 1000) / 1000,
    },
    generatedAt: now,
  };
}

// ==================== MOCK: TRAFFIC FLOWS ====================

function generateMockFlows(): TrafficFlow[] {
  const pairs = [
    {
      c: "northcentralus",
      s: "northcentralus",
      vs: 14.6e9,
      vr: 16.0e9,
      ps: 338e6,
      pr: 382e6,
      r: 1200,
      conn: 4500,
      lat: 2.3,
    },
    {
      c: "us-east-1c",
      s: "us-east-1c",
      vs: 2.6e9,
      vr: 3.1e9,
      ps: 24.9e6,
      pr: 28.4e6,
      r: 210,
      conn: 620,
      lat: 8.8,
    },
    {
      c: "us-central1-c",
      s: "us-central1-c",
      vs: 2.2e9,
      vr: 2.5e9,
      ps: 19.1e6,
      pr: 21.6e6,
      r: 180,
      conn: 540,
      lat: 6.4,
    },
    {
      c: "us-central1-a",
      s: "us-central1-a",
      vs: 2.1e9,
      vr: 1.8e9,
      ps: 16.8e6,
      pr: 14.9e6,
      r: 155,
      conn: 480,
      lat: 5.9,
    },
    {
      c: "us-east-1a",
      s: "us-east-1a",
      vs: 1.9e9,
      vr: 1.8e9,
      ps: 14.2e6,
      pr: 13.6e6,
      r: 120,
      conn: 390,
      lat: 7.1,
    },
    {
      c: "us-east-1b",
      s: "us-east-1b",
      vs: 0.95e9,
      vr: 1.1e9,
      ps: 9.4e6,
      pr: 10.8e6,
      r: 88,
      conn: 280,
      lat: 9.5,
    },
    {
      c: "us-west-1a",
      s: "us-west-1b",
      vs: 0.41e9,
      vr: 0.38e9,
      ps: 4.1e6,
      pr: 3.8e6,
      r: 44,
      conn: 140,
      lat: 22.3,
    },
    {
      c: "us-east-1b",
      s: "us-east-1a",
      vs: 0.32e9,
      vr: 0.3e9,
      ps: 3.2e6,
      pr: 3.0e6,
      r: 38,
      conn: 120,
      lat: 11.2,
    },
    {
      c: "us-central1-f",
      s: "us-central1-f",
      vs: 0.28e9,
      vr: 0.25e9,
      ps: 2.8e6,
      pr: 2.5e6,
      r: 32,
      conn: 95,
      lat: 4.8,
    },
    {
      c: "us-west-2a",
      s: "us-west-2b",
      vs: 0.26e9,
      vr: 0.24e9,
      ps: 2.6e6,
      pr: 2.4e6,
      r: 29,
      conn: 88,
      lat: 19.7,
    },
    {
      c: "ap-southeast-3a",
      s: "ap-southeast-3b",
      vs: 0.22e9,
      vr: 0.2e9,
      ps: 2.2e6,
      pr: 2.0e6,
      r: 25,
      conn: 72,
      lat: 3.4,
    },
    {
      c: "ap-southeast-3b",
      s: "ap-southeast-3a",
      vs: 0.18e9,
      vr: 0.16e9,
      ps: 1.8e6,
      pr: 1.6e6,
      r: 20,
      conn: 60,
      lat: 3.8,
    },
    {
      c: "eu-west-1a",
      s: "eu-west-1b",
      vs: 0.15e9,
      vr: 0.14e9,
      ps: 1.5e6,
      pr: 1.4e6,
      r: 18,
      conn: 52,
      lat: 8.2,
    },
    {
      c: "us-east-1c",
      s: "us-east-1a",
      vs: 0.13e9,
      vr: 0.12e9,
      ps: 1.3e6,
      pr: 1.2e6,
      r: 15,
      conn: 45,
      lat: 12.4,
    },
    {
      c: "ap-northeast-1a",
      s: "ap-northeast-1c",
      vs: 0.09e9,
      vr: 0.08e9,
      ps: 0.9e6,
      pr: 0.8e6,
      r: 10,
      conn: 30,
      lat: 5.1,
    },
  ];
  return pairs.map((p, i) => ({
    id: `flow-${String(i + 1).padStart(3, "0")}`,
    client: p.c,
    clientIp: `10.${i}.1.${(i * 7 + 5) % 254}`,
    clientPort: 40000 + i,
    server: p.s,
    serverIp: `10.${i}.2.${(i * 11 + 3) % 254}`,
    serverPort: i % 3 === 0 ? 5432 : i % 3 === 1 ? 6379 : 443,
    volumeSent: p.vs,
    volumeReceived: p.vr,
    packetsSent: p.ps,
    packetsReceived: p.pr,
    retransmits: p.r,
    connectionCount: p.conn,
    avgLatency: p.lat,
    protocol: i % 3 === 0 ? "TCP" : i % 3 === 1 ? "UDP" : "HTTP",
    isExternal: i % 5 === 0,
    countryCode: i % 5 === 0 ? "US" : "",
    cloudProvider: i % 5 === 0 ? "aws" : "",
    timestamp: new Date(Date.now() - i * 60000).toISOString(),
  }));
}

// ==================== MOCK: DNS ====================

function generateMockDns(): DnsRecord[] {
  const now = Date.now();
  const clients = [
    "api-server-1.internal",
    "api-server-2.internal",
    "otel-collector.internal",
    "alb-primary.internal",
  ];
  const servers = ["dns.ap-southeast-3.internal", "8.8.8.8", "1.1.1.1"];
  const queries: Array<{
    q: string;
    t: DnsQueryType;
    code: DnsResponseCode;
    ans: number;
    lat: number;
  }> = [
    {
      q: "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 1.2,
    },
    {
      q: "redis-cluster.xyz.cache.amazonaws.com",
      t: "A",
      code: "NOERROR",
      ans: 2,
      lat: 0.9,
    },
    {
      q: "apigw.ap-southeast-3.internal",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 0.7,
    },
    {
      q: "d1234567890.cloudfront.net",
      t: "CNAME",
      code: "NOERROR",
      ans: 3,
      lat: 1.8,
    },
    {
      q: "telemetry.external-endpoint.io",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 15.3,
    },
    {
      q: "nonexistent.internal.local",
      t: "A",
      code: "NXDOMAIN",
      ans: 0,
      lat: 2.1,
    },
    {
      q: "mail.ap-southeast-3.internal",
      t: "MX",
      code: "NOERROR",
      ans: 2,
      lat: 1.4,
    },
    {
      q: "_grpc._tcp.otel-collector.internal",
      t: "SRV",
      code: "NOERROR",
      ans: 1,
      lat: 0.8,
    },
    {
      q: "unknown-service.prod.local",
      t: "A",
      code: "NXDOMAIN",
      ans: 0,
      lat: 1.9,
    },
    {
      q: "10.0.4.20.in-addr.arpa",
      t: "PTR",
      code: "NOERROR",
      ans: 1,
      lat: 0.6,
    },
    {
      q: "alb-primary.ap-southeast-3.internal",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 0.5,
    },
    {
      q: "fw-core.ap-southeast-3.internal",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 0.4,
    },
    {
      q: "broken-service.internal",
      t: "A",
      code: "SERVFAIL",
      ans: 0,
      lat: 3200,
    },
    {
      q: "api-staging.ap-southeast-3.internal",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 0.8,
    },
    {
      q: "pg-staging.cluster-abc.ap-southeast-3.rds.amazonaws.com",
      t: "A",
      code: "NOERROR",
      ans: 1,
      lat: 1.1,
    },
    { q: "denied.service.corp", t: "A", code: "REFUSED", ans: 0, lat: 0.3 },
    { q: "api.github.com", t: "A", code: "NOERROR", ans: 4, lat: 12.5 },
    { q: "registry-1.docker.io", t: "A", code: "NOERROR", ans: 2, lat: 22.1 },
    { q: "otlp.newrelic.com", t: "CNAME", code: "NOERROR", ans: 1, lat: 18.9 },
    {
      q: "promtheus.monitoring.internal",
      t: "A",
      code: "NXDOMAIN",
      ans: 0,
      lat: 1.5,
    },
  ];
  return queries.map((q, i) => ({
    id: `dns-${String(i + 1).padStart(3, "0")}`,
    timestamp: new Date(now - (queries.length - i) * 18000).toISOString(),
    client: clients[i % clients.length],
    clientIp: `10.0.${(i % 3) + 2}.${(i * 13 + 11) % 254}`,
    server: servers[i % servers.length],
    serverIp: ["10.0.0.2", "8.8.8.8", "1.1.1.1"][i % 3],
    query: q.q,
    queryType: q.t,
    responseCode: q.code,
    latency: q.lat,
    isError: q.code !== "NOERROR",
    answers: q.ans,
  }));
}

// ==================== MOCK: NETWORK PATHS ====================

function generatePathTimeline(
  baseLat: number,
  variance: number,
  failAt?: [number, number],
): PathTimelinePoint[] {
  const now = Date.now();
  return Array.from({ length: 30 }, (_, i) => {
    const ts = now - (30 - i) * 60000;
    const inFailWindow = failAt && i >= failAt[0] && i < failAt[1];
    const jitter = (Math.random() - 0.5) * variance;
    return {
      timestamp: ts,
      latency: inFailWindow
        ? baseLat * 3 + Math.random() * 50
        : Math.max(0.5, baseLat + jitter),
      reachable: !inFailWindow || Math.random() > 0.4,
    };
  });
}

function generateMockPaths(): NetworkPathRecord[] {
  return [
    {
      id: "path-001",
      sourceLabel: "api-server-1.ap-southeast-3.internal",
      destinationLabel:
        "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
      sourceIp: "10.0.2.11",
      destinationIp: "10.0.4.20",
      latencyMin: 3,
      latencyMax: 18,
      timeline: generatePathTimeline(8, 4),
      hops: [
        {
          id: "h001-1",
          index: 0,
          label: "api-server-1",
          ipAddress: "10.0.2.11",
          hostname: "api-server-1.ap-southeast-3.internal",
          type: "source",
          rtt: 0,
          ttl: 64,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "api-server-1",
            device_ip: "10.0.2.11",
            env: "production",
          },
        },
        {
          id: "h001-2",
          index: 1,
          label: "fw-core",
          ipAddress: "10.0.0.1",
          hostname: "fw-core.ap-southeast-3.internal",
          type: "intermediate",
          rtt: 0.5,
          ttl: 63,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "fw-core",
            device_ip: "10.0.0.1",
            device_type: "firewall",
          },
        },
        {
          id: "h001-3",
          index: 2,
          label: "apigw",
          ipAddress: "10.0.1.5",
          hostname: "apigw.ap-southeast-3.internal",
          type: "intermediate",
          rtt: 4.2,
          ttl: 62,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "apigw",
            device_ip: "10.0.1.5",
            device_type: "gateway",
          },
        },
        {
          id: "h001-4",
          index: 3,
          label: "pg-primary",
          ipAddress: "10.0.4.20",
          hostname: "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
          type: "destination",
          rtt: 3.2,
          ttl: 61,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "pg-primary",
            device_ip: "10.0.4.20",
            device_type: "database",
          },
        },
      ],
    },
    {
      id: "path-002",
      sourceLabel: "otel-collector.ap-southeast-3.internal",
      destinationLabel: "telemetry.external-endpoint.io",
      sourceIp: "10.0.5.10",
      destinationIp: "203.0.113.50",
      latencyMin: 15,
      latencyMax: 185,
      timeline: generatePathTimeline(65, 30, [10, 18]),
      hops: [
        {
          id: "h002-1",
          index: 0,
          label: "otel-collector",
          ipAddress: "10.0.5.10",
          hostname: "otel-collector.ap-southeast-3.internal",
          type: "source",
          rtt: 0,
          ttl: 64,
          status: "reachable",
          packetLoss: 0.5,
          tags: {
            device_hostname: "otel-collector",
            device_ip: "10.0.5.10",
            env: "production",
          },
        },
        {
          id: "h002-2",
          index: 1,
          label: "fw-core",
          ipAddress: "10.0.0.1",
          hostname: "fw-core.ap-southeast-3.internal",
          type: "intermediate",
          rtt: 0.5,
          ttl: 63,
          status: "reachable",
          packetLoss: 0,
          tags: { device_hostname: "fw-core", device_ip: "10.0.0.1" },
        },
        {
          id: "h002-3",
          index: 2,
          label: "CloudFront Edge",
          ipAddress: "10.0.0.50",
          hostname: "d1234567890.cloudfront.net",
          type: "intermediate",
          rtt: 12.5,
          ttl: 62,
          status: "reachable",
          packetLoss: 0,
          tags: { device_hostname: "cloudfront-edge", device_ip: "10.0.0.50" },
        },
        {
          id: "h002-4",
          index: 3,
          label: "203.0.113.1",
          ipAddress: "203.0.113.1",
          hostname: "Unknown",
          type: "unknown",
          rtt: 28,
          ttl: 61,
          status: "unknown",
          packetLoss: 0,
          tags: {},
        },
        {
          id: "h002-5",
          index: 4,
          label: "Unknown",
          ipAddress: "*",
          hostname: "Unknown",
          type: "unknown",
          rtt: 0,
          ttl: 0,
          status: "timeout",
          packetLoss: 100,
          tags: {},
        },
        {
          id: "h002-6",
          index: 5,
          label: "telemetry.external-endpoint.io",
          ipAddress: "203.0.113.50",
          hostname: "telemetry.external-endpoint.io",
          type: "destination",
          rtt: 65,
          ttl: 58,
          status: "reachable",
          packetLoss: 25,
          tags: {
            device_hostname: "external-endpoint",
            device_ip: "203.0.113.50",
          },
        },
      ],
    },
    {
      id: "path-003",
      sourceLabel: "alb-primary.ap-southeast-3.internal",
      destinationLabel: "redis-cluster.xyz.cache.amazonaws.com",
      sourceIp: "10.0.1.10",
      destinationIp: "10.0.4.30",
      latencyMin: 1,
      latencyMax: 5,
      timeline: generatePathTimeline(2.1, 0.8),
      hops: [
        {
          id: "h003-1",
          index: 0,
          label: "alb-primary",
          ipAddress: "10.0.1.10",
          hostname: "alb-primary.ap-southeast-3.internal",
          type: "source",
          rtt: 0,
          ttl: 64,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "alb-primary",
            device_ip: "10.0.1.10",
            env: "production",
          },
        },
        {
          id: "h003-2",
          index: 1,
          label: "apigw",
          ipAddress: "10.0.1.5",
          hostname: "apigw.ap-southeast-3.internal",
          type: "intermediate",
          rtt: 1.2,
          ttl: 63,
          status: "reachable",
          packetLoss: 0,
          tags: { device_hostname: "apigw", device_ip: "10.0.1.5" },
        },
        {
          id: "h003-3",
          index: 2,
          label: "redis-cluster",
          ipAddress: "10.0.4.30",
          hostname: "redis-cluster.xyz.cache.amazonaws.com",
          type: "destination",
          rtt: 0.8,
          ttl: 62,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "redis-cluster",
            device_ip: "10.0.4.30",
            device_type: "cache",
          },
        },
      ],
    },
    {
      id: "path-004",
      sourceLabel: "api-staging.ap-southeast-3.internal",
      destinationLabel:
        "pg-staging.cluster-abc.ap-southeast-3.rds.amazonaws.com",
      sourceIp: "10.1.2.11",
      destinationIp: "10.1.4.20",
      latencyMin: 20,
      latencyMax: 120,
      timeline: generatePathTimeline(45, 25, [5, 12]),
      hops: [
        {
          id: "h004-1",
          index: 0,
          label: "api-staging",
          ipAddress: "10.1.2.11",
          hostname: "api-staging.ap-southeast-3.internal",
          type: "source",
          rtt: 0,
          ttl: 64,
          status: "reachable",
          packetLoss: 0,
          tags: {
            device_hostname: "api-staging",
            device_ip: "10.1.2.11",
            env: "staging",
          },
        },
        {
          id: "h004-2",
          index: 1,
          label: "10.1.0.1",
          ipAddress: "10.1.0.1",
          hostname: "staging-switch.internal",
          type: "intermediate",
          rtt: 20,
          ttl: 63,
          status: "reachable",
          packetLoss: 2.1,
          tags: { device_hostname: "staging-switch", device_ip: "10.1.0.1" },
        },
        {
          id: "h004-3",
          index: 2,
          label: "pg-staging",
          ipAddress: "10.1.4.20",
          hostname: "pg-staging.cluster-abc.ap-southeast-3.rds.amazonaws.com",
          type: "destination",
          rtt: 45,
          ttl: 62,
          status: "reachable",
          packetLoss: 5.3,
          tags: {
            device_hostname: "pg-staging",
            device_ip: "10.1.4.20",
            env: "staging",
            device_type: "database",
          },
        },
      ],
    },
  ];
}

// ==================== API CLIENT ====================

export const networkMapApi = {
  /**
   * List all network nodes
   * Returns nodes with their current status, metrics, and metadata
   */
  async getNodes(): Promise<NetworkNode[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return generateMockNodes();
    }

    const response = await collectorClient.get<NetworkNode[]>(
      NETWORK_MAP_ENDPOINTS.NODES,
    );
    return response.data;
  },

  /**
   * Get all network connections between nodes
   * Note: no standalone GET /connections endpoint exists; connections are
   * included in the topology response from the main GET endpoint.
   */
  async getConnections(): Promise<NetworkConnection[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return generateMockConnections();
    }

    const response = await collectorClient.get<NetworkTopology>(
      NETWORK_MAP_ENDPOINTS.BASE,
    );
    return ((response as any).data?.connections ??
      (response as any).connections ??
      []) as NetworkConnection[];
  },

  /**
   * Get the full network topology including nodes, connections, clusters, and summary
   * This is the primary endpoint for rendering the network map visualization
   */
  async getTopology(): Promise<NetworkTopology> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return generateMockTopology();
    }

    const response = await collectorClient.get<NetworkTopology>(
      NETWORK_MAP_ENDPOINTS.TOPOLOGY,
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both
    return ((response as any).data ?? response) as NetworkTopology;
  },

  /**
   * Get the NWM-native L2/L3 topology as an already graph-shaped payload
   * (nodes + edges) sourced from SNMP/LLDP discovery.
   * Real-only: mock mode returns an empty graph (there is no rich mock).
   */
  async getTopologyGraph(asOf?: string): Promise<TopologyGraphResponse> {
    if (config.useMock) {
      return { nodes: [], edges: [], meta: { nodeCount: 0, edgeCount: 0, asOf: null } };
    }

    const response = await collectorClient.get<TopologyGraphResponse>(
      NETWORK_MAP_ENDPOINTS.TOPOLOGY_GRAPH,
      asOf ? { params: { asOf } } : undefined,
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both
    return ((response as any).data ?? response) as TopologyGraphResponse;
  },

  /**
   * Create a new network node
   * Adds a node to the topology for monitoring
   */
  async createNode(data: CreateNodeRequest): Promise<NetworkNode> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const now = Date.now();
      const newNode: NetworkNode = {
        id: `node-${now}`,
        name: data.name,
        type: data.type,
        status: "unknown",
        ipAddress: data.ipAddress,
        hostname: data.hostname || data.ipAddress,
        region: data.region || "ap-southeast-3",
        zone: data.zone || "ap-southeast-3a",
        provider: data.provider || "custom",
        metadata: data.metadata || {},
        metrics: {
          cpuUsage: 0,
          memoryUsage: 0,
          networkIn: 0,
          networkOut: 0,
          latency: 0,
          packetLoss: 0,
          connections: 0,
          uptime: 0,
        },
        tags: data.tags || [],
        parentId: data.parentId || null,
        positionX: null,
        positionY: null,
        createdAt: now,
        updatedAt: now,
        lastCheckedAt: now,
      };
      return newNode;
    }

    const response = await collectorClient.post<NetworkNode>(
      NETWORK_MAP_ENDPOINTS.NODES,
      data,
    );
    return response.data;
  },

  /**
   * Update an existing network node
   * Supports updating metadata, position, and configuration
   */
  async updateNode(id: string, data: UpdateNodeRequest): Promise<NetworkNode> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const nodes = generateMockNodes();
      const node = nodes.find((n) => n.id === id) || nodes[0];
      return {
        ...node,
        id,
        name: data.name || node.name,
        type: data.type || node.type,
        ipAddress: data.ipAddress || node.ipAddress,
        hostname: data.hostname || node.hostname,
        region: data.region || node.region,
        zone: data.zone || node.zone,
        metadata: data.metadata || node.metadata,
        tags: data.tags || node.tags,
        parentId: data.parentId !== undefined ? data.parentId : node.parentId,
        positionX:
          data.positionX !== undefined ? data.positionX : node.positionX,
        positionY:
          data.positionY !== undefined ? data.positionY : node.positionY,
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.put<NetworkNode>(
      NETWORK_MAP_ENDPOINTS.NODE(id),
      data,
    );
    return response.data;
  },

  /**
   * Delete a network node
   * Removes the node and its connections from the topology
   */
  async deleteNode(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await collectorClient.delete(NETWORK_MAP_ENDPOINTS.NODE(id));
  },

  /**
   * Get traffic flows between network endpoints
   * Real data from ClickHouse network_map_flows table via GetNetworkFlowsHandler
   */
  async getFlows(params?: {
    from?: string;
    to?: string;
    clientService?: string;
    serverService?: string;
    isExternal?: boolean;
    limit?: number;
  }): Promise<TrafficFlow[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return generateMockFlows();
    }
    const response = await collectorClient.get<TrafficFlow[]>(
      NETWORK_MAP_ENDPOINTS.FLOWS,
      { params },
    );
    return response.data ?? [];
  },

  /**
   * Get recent DNS query records
   * Real data from ClickHouse network_map_dns_queries table via GetDnsQueriesHandler
   * Backend returns isError field; timestamp is ISO string.
   */
  async getDns(params?: {
    from?: string;
    to?: string;
    clientService?: string;
    queryType?: string;
    responseCode?: string;
    limit?: number;
  }): Promise<DnsRecord[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return generateMockDns();
    }
    const response = await collectorClient.get<DnsRecord[]>(
      NETWORK_MAP_ENDPOINTS.DNS,
      { params },
    );
    return response.data ?? [];
  },

  /**
   * Get all network path (traceroute) records
   * Real data from PostgreSQL network_map_paths table via GetNetworkPathsHandler
   */
  async getPaths(params?: {
    sourceIp?: string;
    destinationIp?: string;
  }): Promise<NetworkPathRecord[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 450));
      return generateMockPaths();
    }
    const response = await collectorClient.get<NetworkPathRecord[]>(
      NETWORK_MAP_ENDPOINTS.PATHS,
      { params },
    );
    return response.data ?? [];
  },

  /**
   * Get time-series traffic metrics for a specific node
   * Real data from ClickHouse network_map_traffic table via GetNodeTrafficHandler
   */
  async getNodeTraffic(
    nodeId: string,
    params?: { from?: string; to?: string },
  ): Promise<NodeTrafficResponse> {
    const response = await collectorClient.get<NodeTrafficResponse>(
      NETWORK_MAP_ENDPOINTS.NODE_TRAFFIC(nodeId),
      { params },
    );
    return response.data;
  },

  /**
   * Get a single network path by ID
   */
  async getPath(id: string): Promise<NetworkPathRecord> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const paths = generateMockPaths();
      return paths.find((p) => p.id === id) ?? paths[0];
    }
    const response = await collectorClient.get<NetworkPathRecord>(
      NETWORK_MAP_ENDPOINTS.PATH(id),
    );
    return response.data;
  },

  // ==================== SNMP CONFIG ====================

  /**
   * List all SNMP device configs for the organization
   */
  async listSnmpConfigs(): Promise<SnmpDeviceConfig[]> {
    const response = await collectorClient.get<SnmpDeviceConfig[]>(
      NETWORK_MAP_ENDPOINTS.SNMP_CONFIGS,
    );
    return response.data ?? [];
  },

  /**
   * Get a single SNMP device config by ID
   */
  async getSnmpConfig(id: string): Promise<SnmpDeviceConfig> {
    const response = await collectorClient.get<SnmpDeviceConfig>(
      NETWORK_MAP_ENDPOINTS.SNMP_CONFIG(id),
    );
    return response.data;
  },

  /**
   * Create a new SNMP device config for a node
   */
  async createSnmpConfig(payload: CreateSnmpConfigRequest): Promise<SnmpDeviceConfig> {
    const response = await collectorClient.post<SnmpDeviceConfig>(
      NETWORK_MAP_ENDPOINTS.SNMP_CONFIGS,
      payload,
    );
    return response.data;
  },

  /**
   * Update an existing SNMP device config
   */
  async updateSnmpConfig(
    id: string,
    payload: Partial<CreateSnmpConfigRequest>,
  ): Promise<SnmpDeviceConfig> {
    const response = await collectorClient.put<SnmpDeviceConfig>(
      NETWORK_MAP_ENDPOINTS.SNMP_CONFIG(id),
      payload,
    );
    return response.data;
  },

  /**
   * Delete an SNMP device config
   */
  async deleteSnmpConfig(id: string): Promise<void> {
    await collectorClient.delete(NETWORK_MAP_ENDPOINTS.SNMP_CONFIG(id));
  },

  /**
   * Trigger an immediate SNMP poll for a device config
   */
  async triggerSnmpPoll(id: string): Promise<{ message: string }> {
    const response = await collectorClient.post<{ message: string }>(
      NETWORK_MAP_ENDPOINTS.SNMP_POLL(id),
    );
    return response.data;
  },
};

export default networkMapApi;
