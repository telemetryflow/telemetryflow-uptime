import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { NetworkNodeEntity } from "../../entities/NetworkNode.entity";
import { NetworkConnectionEntity } from "../../entities/NetworkConnection.entity";
import { NetworkPathEntity } from "../../entities/NetworkPath.entity";
import {
  NodeType,
  NetworkNodeStatus,
} from "../../../../domain/aggregates/NetworkNode";
import {
  ConnectionType,
  ConnectionStatus,
} from "../../../../domain/aggregates/NetworkConnection";

const seedLogger = new Logger("NetworkMapSeed");

/**
 * Network Map Seed Data
 * Comprehensive nodes + connections + paths for realistic observability testing.
 * All status values use updated enum: HEALTHY / DEGRADED / DOWN / MAINTENANCE / UNKNOWN
 */
export async function seedNetworkMap(dataSource: DataSource): Promise<void> {
  if (process.env.TELEMETRYFLOW_USE_MOCK !== "true") {
    seedLogger.log(
      "Network Map seeds skipped (TELEMETRYFLOW_USE_MOCK != true). Nodes are populated by real SNMP/eBPF/OTEL discovery.",
    );
    return;
  }

  const nodeRepo = dataSource.getRepository(NetworkNodeEntity);
  const connectionRepo = dataSource.getRepository(NetworkConnectionEntity);
  const pathRepo = dataSource.getRepository(NetworkPathEntity);

  // Get default organization
  let orgResult = await dataSource.query(
    `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' AND deleted_at IS NULL LIMIT 1`,
  );
  if (!orgResult.length) {
    orgResult = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
    );
  }

  if (!orgResult.length) {
    seedLogger.warn("No organization found. Skipping network map seeds.");
    return;
  }

  const orgId = orgResult[0].organization_id;
  const now = new Date();

  // ── Internal Nodes ────────────────────────────────────────────────────────

  const cdnNode = nodeRepo.create({
    name: "cloudfront-cdn",
    type: NodeType.CDN,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.0.50",
    hostname: "d1234567890.cloudfront.net",
    region: "global",
    zone: "edge",
    provider: "aws",
    isExternal: false,
    cloudProvider: "aws",
    tags: ["cdn", "global", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { distributionId: "E1ABCDEF2GHIJK", origins: 2 },
  });

  const firewall = nodeRepo.create({
    name: "prod-firewall",
    type: NodeType.FIREWALL,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.0.1",
    hostname: "fw-core.ap-southeast-3.internal",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["security", "firewall", "critical", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { type: "AWS Network Firewall", ruleGroups: 5 },
  });

  const loadBalancer = nodeRepo.create({
    name: "alb-primary",
    type: NodeType.LOAD_BALANCER,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.1.10",
    hostname: "alb-primary.ap-southeast-3.internal",
    port: 443,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["critical", "public", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: {
      instanceType: "application",
      arn: "arn:aws:elasticloadbalancing:ap-southeast-3:123456789:loadbalancer/app/primary-alb",
    },
  });

  const gateway = nodeRepo.create({
    name: "api-gateway",
    type: NodeType.GATEWAY,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.1.5",
    hostname: "apigw.ap-southeast-3.internal",
    port: 8443,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["gateway", "api", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { type: "Kong Gateway", version: "3.5", routes: 42 },
  });

  const dnsServer = nodeRepo.create({
    name: "dns-resolver",
    type: NodeType.DNS_SERVER,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.0.2",
    hostname: "dns.ap-southeast-3.internal",
    port: 53,
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["dns", "network", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { type: "Route53 Resolver", forwardRules: 8 },
  });

  const webServer1 = nodeRepo.create({
    name: "api-server-1",
    type: NodeType.SERVER,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.2.11",
    hostname: "api-server-1.ap-southeast-3.internal",
    port: 3000,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["api", "backend", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { instanceType: "c6g.xlarge" },
  });

  const webServer2 = nodeRepo.create({
    name: "api-server-2",
    type: NodeType.SERVER,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.3.12",
    hostname: "api-server-2.ap-southeast-3.internal",
    port: 3000,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3b",
    provider: "aws",
    isExternal: false,
    tags: ["api", "backend", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { instanceType: "c6g.xlarge" },
  });

  const otelCollector = nodeRepo.create({
    name: "otel-collector",
    type: NodeType.SERVER,
    status: NetworkNodeStatus.DEGRADED,
    ipAddress: "10.0.5.10",
    hostname: "otel-collector.ap-southeast-3.internal",
    port: 4317,
    cluster: "prod-cluster",
    namespace: "observability",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["telemetry", "collector", "production"],
    discoveredFrom: "seed",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { version: "0.92.0", pipelines: ["metrics", "logs", "traces"] },
  });

  const appPod1 = nodeRepo.create({
    name: "app-deployment-abc123",
    type: NodeType.POD,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.244.1.15",
    hostname: "app-deployment-abc123",
    port: 8080,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["kubernetes", "app", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
  });

  const appPod2 = nodeRepo.create({
    name: "app-deployment-def456",
    type: NodeType.POD,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.244.2.20",
    hostname: "app-deployment-def456",
    port: 8080,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3b",
    provider: "aws",
    isExternal: false,
    tags: ["kubernetes", "app", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
  });

  const dbServer = nodeRepo.create({
    name: "postgres-primary",
    type: NodeType.DATABASE,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.4.20",
    hostname: "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
    port: 5432,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    cloudProvider: "aws",
    tags: ["database", "critical", "rds", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { engine: "PostgreSQL 15.4", instanceClass: "db.r6g.xlarge" },
  });

  const clickhouseDb = nodeRepo.create({
    name: "clickhouse-cluster",
    type: NodeType.DATABASE,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.4.30",
    hostname: "clickhouse.prod.telemetryflow.id",
    port: 9000,
    cluster: "prod-cluster",
    namespace: "observability",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["database", "clickhouse", "analytics", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { version: "23.8", shards: 3 },
  });

  const redisCache = nodeRepo.create({
    name: "redis-cluster",
    type: NodeType.CACHE,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.4.35",
    hostname: "redis-cluster.xyz.cache.amazonaws.com",
    port: 6379,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    cloudProvider: "aws",
    tags: ["cache", "redis", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { mode: "cluster", nodes: 6 },
  });

  const natsServer = nodeRepo.create({
    name: "nats-server",
    type: NodeType.SERVER,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "10.0.5.20",
    hostname: "nats.prod.telemetryflow.id",
    port: 4222,
    cluster: "prod-cluster",
    namespace: "production",
    region: "ap-southeast-3",
    zone: "ap-southeast-3a",
    provider: "aws",
    isExternal: false,
    tags: ["messaging", "nats", "production"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { version: "2.10", cluster: true },
  });

  // ── External Nodes ────────────────────────────────────────────────────────

  const stripeApi = nodeRepo.create({
    name: "api.stripe.com",
    type: NodeType.EXTERNAL,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "54.187.174.169",
    hostname: "api.stripe.com",
    port: 443,
    isExternal: true,
    countryCode: "US",
    cloudProvider: "aws",
    tags: ["external", "payment", "stripe"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { service: "Stripe Payment API", category: "payment" },
  });

  const awsS3 = nodeRepo.create({
    name: "s3.ap-southeast-3.amazonaws.com",
    type: NodeType.EXTERNAL,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "52.219.56.1",
    hostname: "s3.ap-southeast-3.amazonaws.com",
    port: 443,
    isExternal: true,
    countryCode: "SG",
    cloudProvider: "aws",
    tags: ["external", "storage", "aws", "s3"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: {
      service: "AWS S3",
      region: "ap-southeast-3",
      category: "storage",
    },
  });

  const sendgrid = nodeRepo.create({
    name: "api.sendgrid.com",
    type: NodeType.EXTERNAL,
    status: NetworkNodeStatus.HEALTHY,
    ipAddress: "167.89.50.2",
    hostname: "api.sendgrid.com",
    port: 443,
    isExternal: true,
    countryCode: "US",
    cloudProvider: null,
    tags: ["external", "email", "sendgrid"],
    discoveredFrom: "otel-traces",
    lastSeenAt: now,
    organizationId: orgId,
    metadata: { service: "SendGrid Email API", category: "communication" },
  });

  // Save all nodes
  await nodeRepo.save([
    cdnNode,
    firewall,
    loadBalancer,
    gateway,
    dnsServer,
    webServer1,
    webServer2,
    otelCollector,
    appPod1,
    appPod2,
    dbServer,
    clickhouseDb,
    redisCache,
    natsServer,
    stripeApi,
    awsS3,
    sendgrid,
  ]);

  seedLogger.log("Created 17 network nodes (14 internal + 3 external)");

  // ── Connections ───────────────────────────────────────────────────────────

  const connections = [
    // CDN → Firewall
    connectionRepo.create({
      sourceNodeId: cdnNode.id,
      targetNodeId: firewall.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 443,
      protocol: "https",
      bandwidth: 10240000,
      latency: 1.5,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // Firewall → Load Balancer
    connectionRepo.create({
      sourceNodeId: firewall.id,
      targetNodeId: loadBalancer.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 443,
      protocol: "https",
      bandwidth: 10240000,
      latency: 0.5,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // Load Balancer → API Gateway
    connectionRepo.create({
      sourceNodeId: loadBalancer.id,
      targetNodeId: gateway.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 8443,
      protocol: "https",
      bandwidth: 8192000,
      latency: 1.2,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Gateway → API Server 1
    connectionRepo.create({
      sourceNodeId: gateway.id,
      targetNodeId: webServer1.id,
      type: ConnectionType.HTTP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 3000,
      protocol: "http",
      bandwidth: 4096000,
      latency: 2.1,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Gateway → API Server 2
    connectionRepo.create({
      sourceNodeId: gateway.id,
      targetNodeId: webServer2.id,
      type: ConnectionType.HTTP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 3000,
      protocol: "http",
      bandwidth: 4096000,
      latency: 2.3,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 1 → PostgreSQL
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: dbServer.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 5432,
      protocol: "postgresql",
      bandwidth: 2048000,
      latency: 3.2,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 2 → PostgreSQL
    connectionRepo.create({
      sourceNodeId: webServer2.id,
      targetNodeId: dbServer.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 5432,
      protocol: "postgresql",
      bandwidth: 2048000,
      latency: 3.5,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 1 → Redis
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: redisCache.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 6379,
      protocol: "redis",
      bandwidth: 1024000,
      latency: 0.8,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 2 → Redis
    connectionRepo.create({
      sourceNodeId: webServer2.id,
      targetNodeId: redisCache.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 6379,
      protocol: "redis",
      bandwidth: 1024000,
      latency: 0.9,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 1 → ClickHouse
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: clickhouseDb.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 9000,
      protocol: "clickhouse",
      bandwidth: 4096000,
      latency: 4.5,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server 1 → OTEL Collector (GRPC) — degraded
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: otelCollector.id,
      type: ConnectionType.GRPC,
      status: ConnectionStatus.FAILED,
      targetPort: 4317,
      protocol: "grpc",
      bandwidth: 512000,
      latency: 15.3,
      packetLoss: 0.5,
      organizationId: orgId,
      metadata: { protocol: "OTLP/gRPC" },
    }),
    // API Server 2 → OTEL Collector (GRPC) — degraded
    connectionRepo.create({
      sourceNodeId: webServer2.id,
      targetNodeId: otelCollector.id,
      type: ConnectionType.GRPC,
      status: ConnectionStatus.FAILED,
      targetPort: 4317,
      protocol: "grpc",
      bandwidth: 512000,
      latency: 16.1,
      packetLoss: 0.5,
      organizationId: orgId,
      metadata: { protocol: "OTLP/gRPC" },
    }),
    // App Pods → NATS
    connectionRepo.create({
      sourceNodeId: appPod1.id,
      targetNodeId: natsServer.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 4222,
      protocol: "nats",
      bandwidth: 256000,
      latency: 1.1,
      packetLoss: 0,
      organizationId: orgId,
    }),
    connectionRepo.create({
      sourceNodeId: appPod2.id,
      targetNodeId: natsServer.id,
      type: ConnectionType.TCP,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 4222,
      protocol: "nats",
      bandwidth: 256000,
      latency: 1.2,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // DNS Resolver → Load Balancer
    connectionRepo.create({
      sourceNodeId: dnsServer.id,
      targetNodeId: loadBalancer.id,
      type: ConnectionType.DNS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 53,
      protocol: "dns",
      bandwidth: 64000,
      latency: 1.1,
      packetLoss: 0,
      organizationId: orgId,
    }),
    // API Server → Stripe (external)
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: stripeApi.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 443,
      protocol: "https",
      bandwidth: 128000,
      latency: 45.2,
      packetLoss: 0.01,
      organizationId: orgId,
      metadata: { isExternal: true },
    }),
    // API Server → AWS S3 (external)
    connectionRepo.create({
      sourceNodeId: webServer1.id,
      targetNodeId: awsS3.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 443,
      protocol: "https",
      bandwidth: 2048000,
      latency: 12.8,
      packetLoss: 0,
      organizationId: orgId,
      metadata: { isExternal: true },
    }),
    // API Server → SendGrid (external)
    connectionRepo.create({
      sourceNodeId: webServer2.id,
      targetNodeId: sendgrid.id,
      type: ConnectionType.HTTPS,
      status: ConnectionStatus.ESTABLISHED,
      targetPort: 443,
      protocol: "https",
      bandwidth: 64000,
      latency: 38.7,
      packetLoss: 0.02,
      organizationId: orgId,
      metadata: { isExternal: true },
    }),
  ];

  await connectionRepo.save(connections);
  seedLogger.log(`Created ${connections.length} network connections`);

  // ── Network Paths (traceroute data) ──────────────────────────────────────

  const makeTimeline = (
    baseLat: number,
    variance: number,
    failWindow?: [number, number],
  ) => {
    const nowMs = Date.now();
    return Array.from({ length: 30 }, (_, i) => {
      const ts = nowMs - (30 - i) * 60000;
      const inFail = failWindow && i >= failWindow[0] && i < failWindow[1];
      const jitter = (Math.random() - 0.5) * variance;
      return {
        timestamp: ts,
        latency: inFail
          ? baseLat * 3 + Math.random() * 50
          : Math.max(0.5, baseLat + jitter),
        reachable: !inFail || Math.random() > 0.4,
      };
    });
  };

  const paths = [
    // Path 1: api-server-1 → postgres-primary (healthy)
    pathRepo.create({
      sourceNodeId: webServer1.id,
      destinationNodeId: dbServer.id,
      sourceLabel: "api-server-1.ap-southeast-3.internal",
      destinationLabel:
        "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
      sourceIp: "10.0.2.11",
      destinationIp: "10.0.4.20",
      latencyMin: 2.8,
      latencyMax: 12.0,
      latencyAvg: 4.5,
      packetLossPct: 0,
      isActive: true,
      lastCheckedAt: now,
      organizationId: orgId,
      timeline: makeTimeline(4.5, 2),
      hops: [
        {
          id: "h001-1",
          index: 0,
          type: "source",
          label: "api-server-1",
          ipAddress: "10.0.2.11",
          hostname: "api-server-1.ap-southeast-3.internal",
          rtt: 0,
          packetLoss: 0,
          ttl: 64,
          status: "reachable",
          tags: {
            device_hostname: "api-server-1",
            device_ip: "10.0.2.11",
            env: "production",
          },
        },
        {
          id: "h001-2",
          index: 1,
          type: "intermediate",
          label: "fw-core",
          ipAddress: "10.0.0.1",
          hostname: "fw-core.ap-southeast-3.internal",
          rtt: 0.5,
          packetLoss: 0,
          ttl: 63,
          status: "reachable",
          tags: {
            device_hostname: "fw-core",
            device_ip: "10.0.0.1",
            device_type: "firewall",
          },
        },
        {
          id: "h001-3",
          index: 2,
          type: "intermediate",
          label: "apigw",
          ipAddress: "10.0.1.5",
          hostname: "apigw.ap-southeast-3.internal",
          rtt: 1.2,
          packetLoss: 0,
          ttl: 62,
          status: "reachable",
          tags: {
            device_hostname: "apigw",
            device_ip: "10.0.1.5",
            device_type: "gateway",
          },
        },
        {
          id: "h001-4",
          index: 3,
          type: "destination",
          label: "postgres-primary",
          ipAddress: "10.0.4.20",
          hostname: "pg-primary.cluster-xyz.ap-southeast-3.rds.amazonaws.com",
          rtt: 3.2,
          packetLoss: 0,
          ttl: 61,
          status: "reachable",
          tags: {
            device_hostname: "pg-primary",
            device_ip: "10.0.4.20",
            device_type: "database",
          },
        },
      ],
    }),

    // Path 2: otel-collector → external (degraded with timeout hop)
    pathRepo.create({
      sourceNodeId: otelCollector.id,
      destinationNodeId: undefined,
      sourceLabel: "otel-collector.ap-southeast-3.internal",
      destinationLabel: "telemetry.external-endpoint.io",
      sourceIp: "10.0.5.10",
      destinationIp: "203.0.113.50",
      latencyMin: 15.0,
      latencyMax: 185.0,
      latencyAvg: 65.0,
      packetLossPct: 12.5,
      isActive: true,
      lastCheckedAt: now,
      organizationId: orgId,
      timeline: makeTimeline(65, 30, [10, 18]),
      hops: [
        {
          id: "h002-1",
          index: 0,
          type: "source",
          label: "otel-collector",
          ipAddress: "10.0.5.10",
          hostname: "otel-collector.ap-southeast-3.internal",
          rtt: 0,
          packetLoss: 0.5,
          ttl: 64,
          status: "reachable",
          tags: {
            device_hostname: "otel-collector",
            device_ip: "10.0.5.10",
            env: "production",
          },
        },
        {
          id: "h002-2",
          index: 1,
          type: "intermediate",
          label: "fw-core",
          ipAddress: "10.0.0.1",
          hostname: "fw-core.ap-southeast-3.internal",
          rtt: 0.5,
          packetLoss: 0,
          ttl: 63,
          status: "reachable",
          tags: { device_hostname: "fw-core", device_ip: "10.0.0.1" },
        },
        {
          id: "h002-3",
          index: 2,
          type: "intermediate",
          label: "CloudFront Edge",
          ipAddress: "10.0.0.50",
          hostname: "d1234567890.cloudfront.net",
          rtt: 12.5,
          packetLoss: 0,
          ttl: 62,
          status: "reachable",
          tags: { device_hostname: "cloudfront-edge", device_ip: "10.0.0.50" },
        },
        {
          id: "h002-4",
          index: 3,
          type: "intermediate",
          label: "203.0.113.1",
          ipAddress: "203.0.113.1",
          hostname: "Unknown",
          rtt: 28,
          packetLoss: 0,
          ttl: 61,
          status: "unknown",
          tags: {},
        },
        {
          id: "h002-5",
          index: 4,
          type: "intermediate",
          label: "*",
          ipAddress: "*",
          hostname: "Unknown",
          rtt: 0,
          packetLoss: 100,
          ttl: 0,
          status: "timeout",
          tags: {},
        },
        {
          id: "h002-6",
          index: 5,
          type: "destination",
          label: "telemetry.external-endpoint.io",
          ipAddress: "203.0.113.50",
          hostname: "telemetry.external-endpoint.io",
          rtt: 65,
          packetLoss: 25,
          ttl: 58,
          status: "reachable",
          tags: {
            device_hostname: "external-endpoint",
            device_ip: "203.0.113.50",
          },
        },
      ],
    }),

    // Path 3: alb-primary → redis-cluster (fast, healthy)
    pathRepo.create({
      sourceNodeId: loadBalancer.id,
      destinationNodeId: redisCache.id,
      sourceLabel: "alb-primary.ap-southeast-3.internal",
      destinationLabel: "redis-cluster.xyz.cache.amazonaws.com",
      sourceIp: "10.0.1.10",
      destinationIp: "10.0.4.35",
      latencyMin: 0.8,
      latencyMax: 4.5,
      latencyAvg: 1.9,
      packetLossPct: 0,
      isActive: true,
      lastCheckedAt: now,
      organizationId: orgId,
      timeline: makeTimeline(1.9, 0.6),
      hops: [
        {
          id: "h003-1",
          index: 0,
          type: "source",
          label: "alb-primary",
          ipAddress: "10.0.1.10",
          hostname: "alb-primary.ap-southeast-3.internal",
          rtt: 0,
          packetLoss: 0,
          ttl: 64,
          status: "reachable",
          tags: {
            device_hostname: "alb-primary",
            device_ip: "10.0.1.10",
            env: "production",
          },
        },
        {
          id: "h003-2",
          index: 1,
          type: "intermediate",
          label: "apigw",
          ipAddress: "10.0.1.5",
          hostname: "apigw.ap-southeast-3.internal",
          rtt: 1.2,
          packetLoss: 0,
          ttl: 63,
          status: "reachable",
          tags: { device_hostname: "apigw", device_ip: "10.0.1.5" },
        },
        {
          id: "h003-3",
          index: 2,
          type: "destination",
          label: "redis-cluster",
          ipAddress: "10.0.4.35",
          hostname: "redis-cluster.xyz.cache.amazonaws.com",
          rtt: 0.8,
          packetLoss: 0,
          ttl: 62,
          status: "reachable",
          tags: {
            device_hostname: "redis-cluster",
            device_ip: "10.0.4.35",
            device_type: "cache",
          },
        },
      ],
    }),

    // Path 4: api-server-1 → stripe (external, high latency)
    pathRepo.create({
      sourceNodeId: webServer1.id,
      destinationNodeId: stripeApi.id,
      sourceLabel: "api-server-1.ap-southeast-3.internal",
      destinationLabel: "api.stripe.com",
      sourceIp: "10.0.2.11",
      destinationIp: "54.187.174.169",
      latencyMin: 38.0,
      latencyMax: 95.0,
      latencyAvg: 45.2,
      packetLossPct: 0.01,
      isActive: true,
      lastCheckedAt: now,
      organizationId: orgId,
      timeline: makeTimeline(45.2, 12),
      hops: [
        {
          id: "h004-1",
          index: 0,
          type: "source",
          label: "api-server-1",
          ipAddress: "10.0.2.11",
          hostname: "api-server-1.ap-southeast-3.internal",
          rtt: 0,
          packetLoss: 0,
          ttl: 64,
          status: "reachable",
          tags: {
            device_hostname: "api-server-1",
            device_ip: "10.0.2.11",
            env: "production",
          },
        },
        {
          id: "h004-2",
          index: 1,
          type: "intermediate",
          label: "fw-core",
          ipAddress: "10.0.0.1",
          hostname: "fw-core.ap-southeast-3.internal",
          rtt: 0.5,
          packetLoss: 0,
          ttl: 63,
          status: "reachable",
          tags: { device_hostname: "fw-core", device_ip: "10.0.0.1" },
        },
        {
          id: "h004-3",
          index: 2,
          type: "intermediate",
          label: "CloudFront Edge",
          ipAddress: "10.0.0.50",
          hostname: "d1234567890.cloudfront.net",
          rtt: 12.5,
          packetLoss: 0,
          ttl: 62,
          status: "reachable",
          tags: { device_hostname: "cloudfront-edge", device_ip: "10.0.0.50" },
        },
        {
          id: "h004-4",
          index: 3,
          type: "intermediate",
          label: "104.18.0.1",
          ipAddress: "104.18.0.1",
          hostname: "cdn.cloudflare.net",
          rtt: 18.3,
          packetLoss: 0,
          ttl: 61,
          status: "reachable",
          tags: {},
        },
        {
          id: "h004-5",
          index: 4,
          type: "destination",
          label: "api.stripe.com",
          ipAddress: "54.187.174.169",
          hostname: "api.stripe.com",
          rtt: 45.2,
          packetLoss: 0.01,
          ttl: 60,
          status: "reachable",
          tags: {
            device_hostname: "stripe-api",
            device_ip: "54.187.174.169",
            device_type: "external",
          },
        },
      ],
    }),
  ];

  await pathRepo.save(paths);
  seedLogger.log(`Created ${paths.length} network path records`);
  seedLogger.log("Network Map seed completed successfully");
}
