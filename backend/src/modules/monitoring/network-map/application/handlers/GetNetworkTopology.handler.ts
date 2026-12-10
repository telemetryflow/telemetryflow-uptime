import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { GetNetworkTopologyQuery } from "../queries";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

// K8s quantity parsers (mirror kubernetes/GetK8sNodeMetrics.handler.ts).
function parseCpuCores(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("m")) return parseInt(raw, 10) / 1000;
  if (raw.endsWith("n")) return parseInt(raw, 10) / 1_000_000_000;
  return parseFloat(raw) || 0;
}

function parseMemoryBytes(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("Ki")) return parseInt(raw, 10) * 1024;
  if (raw.endsWith("Mi")) return parseInt(raw, 10) * 1024 ** 2;
  if (raw.endsWith("Gi")) return parseInt(raw, 10) * 1024 ** 3;
  if (raw.endsWith("Ti")) return parseInt(raw, 10) * 1024 ** 4;
  if (raw.endsWith("k") || raw.endsWith("K")) return parseInt(raw, 10) * 1000;
  if (raw.endsWith("M")) return parseInt(raw, 10) * 1000 ** 2;
  if (raw.endsWith("G")) return parseInt(raw, 10) * 1000 ** 3;
  return parseInt(raw, 10) || 0;
}

function mapVMStatus(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "running") return "healthy";
  if (s === "stopped" || s === "terminated" || s === "failed") return "down";
  if (s === "degraded") return "degraded";
  return "unknown";
}

function mapAgentStatus(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "active" || s === "online") return "healthy";
  if (s === "inactive" || s === "offline") return "down";
  if (s === "degraded") return "degraded";
  return "unknown";
}

function mapK8sNodeStatus(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "ready") return "healthy";
  if (s === "notready" || s === "not_ready" || s === "failed") return "down";
  if (s === "degraded") return "degraded";
  return "unknown";
}

function mapPodPhase(phase: string): string {
  const s = (phase || "").toLowerCase();
  if (s === "running") return "healthy";
  if (s === "succeeded") return "healthy";
  if (s === "pending") return "degraded";
  if (s === "failed") return "down";
  return "unknown";
}

function makeConnection(
  id: string,
  sourceNodeId: string,
  targetNodeId: string,
  meta: Record<string, string>,
  port = 0,
): any {
  return {
    id,
    sourceNodeId,
    targetNodeId,
    status: "active",
    protocol: "tcp",
    port,
    latency: 0,
    bandwidth: 0,
    throughput: 0,
    packetLoss: 0,
    encrypted: true,
    bidirectional: true,
    metadata: meta,
    createdAt: Date.now(),
    lastCheckedAt: Date.now(),
  };
}

function makeNode(
  id: string,
  name: string,
  type: string,
  status: string,
  metadata: Record<string, unknown>,
  overrides: Record<string, unknown> = {},
): any {
  const now = Date.now();
  return {
    id,
    name,
    type,
    status,
    ipAddress: "0.0.0.0",
    hostname: name,
    region: "default",
    zone: "default",
    provider: "kubernetes",
    metadata: { source: "kubernetes", ...metadata },
    metrics: {
      cpuUsage: 0,
      memoryUsage: 0,
      networkIn: 0,
      networkOut: 0,
      latency: 0,
      packetLoss: 0,
      connections: 0,
      uptime: 100,
    },
    tags: [],
    parentId: null,
    positionX: null,
    positionY: null,
    createdAt: now,
    updatedAt: now,
    lastCheckedAt: now,
    ...overrides,
  };
}

/**
 * Checks if a pod's labels match a service's selector.
 * All selector key-value pairs must be present in the pod's labels.
 */
function labelsMatchSelector(
  podLabels: Record<string, string> | null,
  serviceSelector: Record<string, string> | null,
): boolean {
  if (!serviceSelector || Object.keys(serviceSelector).length === 0) return false;
  if (!podLabels) return false;
  return Object.entries(serviceSelector).every(
    ([k, v]) => podLabels[k] === v,
  );
}

interface NodeTrafficSnapshot {
  cpuUsage: number;
  memoryUsage: number;
  networkIn: number;
  networkOut: number;
  connections: number;
}

@QueryHandler(GetNetworkTopologyQuery)
export class GetNetworkTopologyHandler implements IQueryHandler<GetNetworkTopologyQuery> {
  private readonly logger = new Logger(GetNetworkTopologyHandler.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  /**
   * Fetch the latest per-node traffic snapshot (last 15m) from network_map_traffic,
   * keyed by the raw node UUID (= virtual_machines.id). Best-effort: a ClickHouse
   * failure must never break topology — returns an empty map on error.
   */
  private async fetchTrafficSnapshots(
    organizationId: string,
  ): Promise<Map<string, NodeTrafficSnapshot>> {
    const map = new Map<string, NodeTrafficSnapshot>();
    try {
      const db = this.clickhouse.getDatabase();
      const sql = `
        SELECT
          toString(node_id)                        AS node_id,
          argMax(cpu_usage, timestamp)             AS cpu_usage,
          argMax(memory_usage, timestamp)          AS memory_usage,
          argMax(network_in, timestamp)            AS network_in,
          argMax(network_out, timestamp)           AS network_out,
          argMax(active_connections, timestamp)    AS active_connections
        FROM ${db}.network_map_traffic
        WHERE organization_id = {orgId:String}
          AND timestamp >= now64(3) - INTERVAL 15 MINUTE
        GROUP BY node_id
      `;
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: { orgId: organizationId },
        format: "JSONEachRow",
      });
      const rows: any[] = await result.json();
      for (const r of rows) {
        map.set(r.node_id, {
          cpuUsage: Number(r.cpu_usage) || 0,
          memoryUsage: Number(r.memory_usage) || 0,
          networkIn: Number(r.network_in) || 0,
          networkOut: Number(r.network_out) || 0,
          connections: Number(r.active_connections) || 0,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Topology traffic enrichment skipped (ClickHouse): ${error?.message}`,
      );
    }
    return map;
  }

  /**
   * Latest (last 15m) raw cpu (cores) + memory (bytes) usage per K8s node and pod
   * from kubernetes_metrics. Node keyed by name; pod keyed by `namespace/name`.
   * Best-effort — empty maps on ClickHouse failure.
   */
  private async fetchK8sSnapshots(
    clusterIds: string[],
  ): Promise<{
    nodes: Map<string, { cpu: number; mem: number }>;
    pods: Map<string, { cpu: number; mem: number }>;
  }> {
    const nodes = new Map<string, { cpu: number; mem: number }>();
    const pods = new Map<string, { cpu: number; mem: number }>();
    if (clusterIds.length === 0) return { nodes, pods };
    try {
      const db = this.clickhouse.getDatabase();
      const sql = `
        SELECT
          resource_type,
          resource_name,
          namespace,
          metric_name,
          argMax(value, timestamp) AS value
        FROM ${db}.kubernetes_metrics
        WHERE cluster_id IN {clusterIds:Array(String)}
          AND metric_name IN (
            'k8s.node.cpu.usage', 'k8s.node.memory.usage',
            'k8s.pod.container.cpu_usage', 'k8s.pod.container.memory_usage'
          )
          AND timestamp >= now64(3) - INTERVAL 15 MINUTE
        GROUP BY resource_type, resource_name, namespace, metric_name
      `;
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: { clusterIds },
        format: "JSONEachRow",
      });
      const rows: any[] = await result.json();
      for (const r of rows) {
        const val = Number(r.value) || 0;
        if (r.resource_type === "node") {
          const cur = nodes.get(r.resource_name) ?? { cpu: 0, mem: 0 };
          if (r.metric_name === "k8s.node.cpu.usage") cur.cpu = val;
          else if (r.metric_name === "k8s.node.memory.usage") cur.mem = val;
          nodes.set(r.resource_name, cur);
        } else if (r.resource_type === "pod") {
          const key = `${r.namespace}/${r.resource_name}`;
          const cur = pods.get(key) ?? { cpu: 0, mem: 0 };
          if (r.metric_name === "k8s.pod.container.cpu_usage") cur.cpu = val;
          else if (r.metric_name === "k8s.pod.container.memory_usage") cur.mem = val;
          pods.set(key, cur);
        }
      }
    } catch (error) {
      this.logger.warn(
        `Topology K8s enrichment skipped (ClickHouse): ${error?.message}`,
      );
    }
    return { nodes, pods };
  }

  async execute(query: GetNetworkTopologyQuery): Promise<any> {
    const { organizationId, cluster } = query;
    const now = Date.now();

    // ── 1. Virtual Machines ──────────────────────────────────────────────
    const vmRows = await this.dataSource
      .createQueryBuilder()
      .select([
        "vm.id AS id",
        "vm.name AS name",
        "vm.display_name AS display_name",
        "vm.hostname AS hostname",
        "vm.ip_addresses AS ip_addresses",
        "vm.provider AS provider",
        "vm.region AS region",
        "vm.zone AS zone",
        "vm.status AS status",
        "vm.instance_type AS instance_type",
        "vm.os_type AS os_type",
        "vm.cpu_cores AS cpu_cores",
        "vm.memory_gb AS memory_gb",
        "vm.tags AS tags",
        "vm.agent_id AS agent_id",
        "vm.last_seen AS last_seen",
        "vm.created_at AS created_at",
        "vm.updated_at AS updated_at",
      ])
      .from("virtual_machines", "vm")
      .where("vm.organization_id = :organizationId", { organizationId })
      .andWhere("vm.deleted_at IS NULL")
      .getRawMany();

    // ── 2. Kubernetes Nodes ───────────────────────────────────────────────
    let k8sQb = this.dataSource
      .createQueryBuilder()
      .select([
        "kn.id AS id",
        "kn.name AS name",
        "kn.status AS status",
        "kn.cluster_id AS cluster_id",
        "kc.name AS cluster_name",
        "kc.region AS region",
        "kc.provider AS provider",
        "kn.kubernetes_version AS kubernetes_version",
        "kn.cpu_capacity AS cpu_capacity",
        "kn.memory_capacity AS memory_capacity",
        "kn.labels AS labels",
        "kn.created_at AS created_at",
        "kn.updated_at AS updated_at",
      ])
      .from("kubernetes_nodes", "kn")
      .innerJoin("kubernetes_clusters", "kc", "kc.id = kn.cluster_id")
      .where("kc.organization_id = :organizationId", { organizationId })
      .andWhere("kc.deleted_at IS NULL");

    if (cluster) {
      k8sQb = k8sQb.andWhere("kc.name = :cluster", { cluster });
    }

    const k8sRows = await k8sQb.getRawMany();

    // ── 3. Agents ─────────────────────────────────────────────────────────
    const agentRows = await this.dataSource
      .createQueryBuilder()
      .select([
        "a.id AS id",
        "a.name AS name",
        "a.type AS type",
        "a.host AS host",
        "a.status AS status",
        "a.version AS version",
        "a.last_heartbeat AS last_heartbeat",
        "a.created_at AS created_at",
        "a.updated_at AS updated_at",
      ])
      .from("agents", "a")
      .where("a.organization_id = :organizationId", { organizationId })
      .andWhere("a.deleted_at IS NULL")
      .getRawMany();

    // ── 4. Kubernetes Pods ────────────────────────────────────────────────
    const clusterIds = [...new Set(k8sRows.map((kn: any) => kn.cluster_id))];
    let podRows: any[] = [];
    if (clusterIds.length > 0) {
      podRows = await this.dataSource
        .createQueryBuilder()
        .select([
          "kp.id AS id",
          "kp.name AS name",
          "kp.namespace AS namespace",
          "kp.node AS node_name",
          "kp.phase AS phase",
          "kp.ip AS ip",
          "kp.labels AS labels",
          "kp.cluster_id AS cluster_id",
          "kp.created_at AS created_at",
        ])
        .from("kubernetes_pods", "kp")
        .where("kp.cluster_id IN (:...clusterIds)", { clusterIds })
        .getRawMany();
    }

    // ── 5. Kubernetes Services ────────────────────────────────────────────
    let svcRows: any[] = [];
    if (clusterIds.length > 0) {
      svcRows = await this.dataSource
        .createQueryBuilder()
        .select([
          "ks.id AS id",
          "ks.name AS name",
          "ks.namespace AS namespace",
          "ks.type AS type",
          "ks.cluster_ip AS cluster_ip",
          "ks.endpoint_count AS endpoint_count",
          "ks.selector AS selector",
          "ks.ports AS ports",
          "ks.cluster_id AS cluster_id",
          "ks.created_at AS created_at",
        ])
        .from("kubernetes_services", "ks")
        .where("ks.cluster_id IN (:...clusterIds)", { clusterIds })
        .getRawMany();
    }

    // ── 6. Kubernetes Ingresses ───────────────────────────────────────────
    let ingressRows: any[] = [];
    if (clusterIds.length > 0) {
      ingressRows = await this.dataSource
        .createQueryBuilder()
        .select([
          "ki.id AS id",
          "ki.name AS name",
          "ki.namespace AS namespace",
          "ki.ingress_class AS ingress_class",
          "ki.rules AS rules",
          "ki.load_balancers AS load_balancers",
          "ki.cluster_id AS cluster_id",
          "ki.created_at AS created_at",
        ])
        .from("kubernetes_ingresses", "ki")
        .where("ki.cluster_id IN (:...clusterIds)", { clusterIds })
        .getRawMany();
    }

    // ── Map to frontend NetworkNode shape ─────────────────────────────────

    // VMs
    const vmNodes = vmRows.map((vm: any) => {
      const ips: string[] = vm.ip_addresses || [];
      return makeNode(`vm-${vm.id}`, vm.display_name || vm.name, "server", mapVMStatus(vm.status), {
        source: "vm", vmId: vm.id, instanceType: vm.instance_type,
        osType: vm.os_type, cpuCores: vm.cpu_cores, memoryGb: vm.memory_gb, agentId: vm.agent_id,
      }, {
        ipAddress: ips[0] || "0.0.0.0",
        hostname: vm.hostname || vm.name,
        region: vm.region || "default",
        zone: vm.zone || "default",
        provider: vm.provider || "custom",
        tags: Object.keys(vm.tags || {}).map((k) => `${k}:${(vm.tags as any)[k]}`),
        createdAt: vm.created_at ? new Date(vm.created_at).getTime() : now,
        updatedAt: vm.updated_at ? new Date(vm.updated_at).getTime() : now,
        lastCheckedAt: vm.last_seen ? new Date(vm.last_seen).getTime() : now,
      });
    });

    // K8s Nodes
    const k8sNodes = k8sRows.map((kn: any) => makeNode(
      `k8s-${kn.id}`, kn.name, "server", mapK8sNodeStatus(kn.status), {
        source: "kubernetes", nodeId: kn.id, clusterId: kn.cluster_id,
        clusterName: kn.cluster_name, kubernetesVersion: kn.kubernetes_version,
        cpuCapacity: kn.cpu_capacity, memoryCapacity: kn.memory_capacity,
      }, {
        region: kn.region || "default",
        provider: kn.provider || "kubernetes",
        kubernetesResourceType: "node",
        kubernetesId: kn.id,
        kubernetesClusterName: kn.cluster_name,
        tags: Object.keys(kn.labels || {}).map((k) => `${k}:${(kn.labels as any)[k]}`).slice(0, 5),
        createdAt: kn.created_at ? new Date(kn.created_at).getTime() : now,
        updatedAt: kn.updated_at ? new Date(kn.updated_at).getTime() : now,
      },
    ));

    // Agents (deduplicated against VMs)
    const vmHostnames = new Set(vmRows.map((vm: any) => vm.hostname).filter(Boolean));
    const agentNodes = agentRows
      .filter((a: any) => !vmHostnames.has(a.host))
      .map((a: any) => makeNode(
        `agent-${a.id}`, a.name, "server", mapAgentStatus(a.status), {
          source: "agent", agentId: a.id, agentType: a.type, version: a.version,
        }, {
          hostname: a.host || a.name,
          provider: "agent",
          tags: [`type:${a.type}`],
          createdAt: a.created_at ? new Date(a.created_at).getTime() : now,
          lastCheckedAt: a.last_heartbeat ? new Date(a.last_heartbeat).getTime() : now,
        },
      ));

    // K8s Pods
    const k8sNodeNameToId = new Map<string, string>();
    for (const kn of k8sRows) k8sNodeNameToId.set(kn.name, `k8s-${kn.id}`);
    const clusterNameMap = new Map<string, string>();
    for (const kn of k8sRows) clusterNameMap.set(kn.cluster_id, kn.cluster_name);

    const podNodes = podRows.map((pod: any) => makeNode(
      `pod-${pod.id}`, pod.name, "pod", mapPodPhase(pod.phase), {
        source: "kubernetes", podId: pod.id, clusterId: pod.cluster_id,
        phase: pod.phase, namespace: pod.namespace, nodeName: pod.node_name,
      }, {
        ipAddress: pod.ip || "0.0.0.0",
        namespace: pod.namespace,
        cluster: clusterNameMap.get(pod.cluster_id) || "",
        kubernetesResourceType: "pod",
        kubernetesId: pod.id,
        kubernetesClusterName: clusterNameMap.get(pod.cluster_id) || "",
        kubernetesNamespace: pod.namespace,
        podIP: pod.ip,
        kubernetesLabels: pod.labels,
        parentId: k8sNodeNameToId.get(pod.node_name) || null,
      },
    ));

    // K8s Services
    const serviceNodes = svcRows.map((svc: any) => makeNode(
      `svc-${svc.id}`, svc.name, "service", svc.endpoint_count > 0 ? "healthy" : "degraded", {
        source: "kubernetes", serviceId: svc.id, clusterId: svc.cluster_id,
        serviceType: svc.type, endpointCount: svc.endpoint_count,
        ports: svc.ports, selector: svc.selector,
      }, {
        ipAddress: svc.cluster_ip || "0.0.0.0",
        namespace: svc.namespace,
        cluster: clusterNameMap.get(svc.cluster_id) || "",
        kubernetesResourceType: "service",
        kubernetesId: svc.id,
        kubernetesClusterName: clusterNameMap.get(svc.cluster_id) || "",
        kubernetesNamespace: svc.namespace,
        serviceClusterIP: svc.cluster_ip,
      },
    ));

    // K8s Ingresses
    const ingressNodes = ingressRows.map((ing: any) => {
      const lbs = ing.load_balancers || [];
      return makeNode(
        `ing-${ing.id}`, ing.name, "ingress", lbs.length > 0 ? "healthy" : "degraded", {
          source: "kubernetes", ingressId: ing.id, clusterId: ing.cluster_id,
          ingressClass: ing.ingress_class, rules: ing.rules, loadBalancers: lbs,
        }, {
          ipAddress: lbs[0] || "0.0.0.0",
          namespace: ing.namespace,
          cluster: clusterNameMap.get(ing.cluster_id) || "",
          kubernetesResourceType: "ingress",
          kubernetesId: ing.id,
          kubernetesClusterName: clusterNameMap.get(ing.cluster_id) || "",
          kubernetesNamespace: ing.namespace,
          isExternal: true,
        },
      );
    });

    const allNodes = [...vmNodes, ...k8sNodes, ...agentNodes, ...podNodes, ...serviceNodes, ...ingressNodes];

    // ── Enrich node metrics from ClickHouse network_map_traffic ───────────
    // Real cpu/memory/network/connections, fed by agent heartbeats. Keyed by the
    // raw VM UUID (network_map_traffic.node_id); VM nodes expose it via metadata.vmId.
    const trafficMap = await this.fetchTrafficSnapshots(organizationId);
    if (trafficMap.size > 0) {
      for (const node of allNodes) {
        const vmId = (node.metadata as any)?.vmId;
        const snap = vmId ? trafficMap.get(String(vmId)) : undefined;
        if (snap) {
          node.metrics.cpuUsage = snap.cpuUsage;
          node.metrics.memoryUsage = snap.memoryUsage;
          node.metrics.networkIn = snap.networkIn;
          node.metrics.networkOut = snap.networkOut;
          node.metrics.connections = snap.connections;
        }
      }
    }

    // ── Enrich K8s node + pod metrics from kubernetes_metrics ─────────────
    // Node usage (cores/bytes) normalized to % of node capacity; pod usage
    // normalized to % of the capacity of the node it runs on.
    const cpuCapMap = new Map<string, number>();
    const memCapMap = new Map<string, number>();
    for (const kn of k8sRows) {
      const cpu = parseCpuCores(kn.cpu_capacity);
      const mem = parseMemoryBytes(kn.memory_capacity);
      if (cpu > 0) cpuCapMap.set(kn.name, cpu);
      if (mem > 0) memCapMap.set(kn.name, mem);
    }
    const k8sSnap = await this.fetchK8sSnapshots(clusterIds as string[]);
    if (k8sSnap.nodes.size > 0 || k8sSnap.pods.size > 0) {
      const pct = (v: number, cap?: number) =>
        cap && cap > 0 ? Math.min(100, (v / cap) * 100) : 0;
      for (const node of allNodes) {
        const meta = node.metadata as any;
        if (node.type === "pod") {
          const snap = k8sSnap.pods.get(`${node.namespace}/${node.name}`);
          if (!snap) continue;
          const nodeName = meta?.nodeName;
          node.metrics.cpuUsage = pct(snap.cpu, cpuCapMap.get(nodeName));
          node.metrics.memoryUsage = pct(snap.mem, memCapMap.get(nodeName));
        } else if (meta?.source === "kubernetes" && node.kubernetesResourceType === "node") {
          const snap = k8sSnap.nodes.get(node.name);
          if (!snap) continue;
          node.metrics.cpuUsage = pct(snap.cpu, cpuCapMap.get(node.name));
          node.metrics.memoryUsage = pct(snap.mem, memCapMap.get(node.name));
        }
      }
    }

    // ── Build connections ────────────────────────────────────────────────
    const connections: any[] = [];

    // 1. Agent → VM (via vm.agent_id)
    const agentIdToNodeId = new Map<string, string>();
    for (const a of agentRows) agentIdToNodeId.set(a.id, `agent-${a.id}`);
    for (const vm of vmRows) {
      if (vm.agent_id && agentIdToNodeId.has(vm.agent_id)) {
        connections.push(makeConnection(
          `conn-agent-vm-${vm.agent_id}-${vm.id}`,
          `agent-${vm.agent_id}`, `vm-${vm.id}`,
          { type: "agent-to-vm" },
        ));
      }
    }

    // 2. Agent → K8s Node (hostname match)
    for (const a of agentRows) {
      if (a.host && k8sNodeNameToId.has(a.host)) {
        connections.push(makeConnection(
          `conn-agent-k8s-${a.id}-${a.host}`,
          `agent-${a.id}`, k8sNodeNameToId.get(a.host)!,
          { type: "agent-to-k8s-node" },
        ));
      }
    }

    // 3. K8s Node cluster interconnection (hub-and-spoke)
    const clusterNodeIds = new Map<string, string[]>();
    for (const kn of k8sRows) {
      if (!clusterNodeIds.has(kn.cluster_id)) clusterNodeIds.set(kn.cluster_id, []);
      clusterNodeIds.get(kn.cluster_id)!.push(`k8s-${kn.id}`);
    }
    for (const [, nodeIds] of clusterNodeIds) {
      if (nodeIds.length > 1) {
        const hub = nodeIds[0];
        for (let i = 1; i < nodeIds.length; i++) {
          connections.push(makeConnection(
            `conn-k8s-cluster-${hub}-${nodeIds[i]}`,
            hub, nodeIds[i],
            { type: "k8s-cluster-internal" },
            6443,
          ));
        }
      }
    }

    // 4. Pod → Node (pod runs on node)
    for (const pod of podRows) {
      if (pod.node_name && k8sNodeNameToId.has(pod.node_name)) {
        connections.push(makeConnection(
          `conn-pod-node-${pod.id}`,
          `pod-${pod.id}`, k8sNodeNameToId.get(pod.node_name)!,
          { type: "pod-to-node", namespace: pod.namespace },
        ));
      }
    }

    // 5. Service → Pod (label selector matching)
    for (const svc of svcRows) {
      const selector = svc.selector;
      if (!selector || Object.keys(selector).length === 0) continue;

      for (const pod of podRows) {
        // Must be same cluster + same namespace
        if (pod.cluster_id !== svc.cluster_id) continue;
        if (pod.namespace !== svc.namespace) continue;

        if (labelsMatchSelector(pod.labels, selector)) {
          connections.push(makeConnection(
            `conn-svc-pod-${svc.id}-${pod.id}`,
            `svc-${svc.id}`, `pod-${pod.id}`,
            { type: "service-to-pod", namespace: svc.namespace },
          ));
        }
      }
    }

    // 6. Ingress → Service (rule backend matching)
    for (const ing of ingressRows) {
      const rules = ing.rules || [];
      for (const rule of rules) {
        const paths = rule.paths || [];
        for (const path of paths) {
          const backendName = path.service_name || path.serviceName;
          if (!backendName) continue;

          // Find matching service by name + namespace + cluster
          const matchingSvc = svcRows.find(
            (s: any) =>
              s.name === backendName &&
              s.namespace === ing.namespace &&
              s.cluster_id === ing.cluster_id,
          );
          if (matchingSvc) {
            connections.push(makeConnection(
              `conn-ing-svc-${ing.id}-${matchingSvc.id}`,
              `ing-${ing.id}`, `svc-${matchingSvc.id}`,
              {
                type: "ingress-to-service",
                host: rule.host || "*",
                path: path.path || "/",
              },
            ));
          }
        }
      }
    }

    // ── Derive connection throughput from endpoint node rates ─────────────
    // No probe measures per-edge latency/packetLoss for these synthesized links,
    // so those stay 0 (fabricating them would be misleading). Throughput is real:
    // the max byte-rate observed at either endpoint (bytes/s).
    if (trafficMap.size > 0) {
      const nodeById = new Map(allNodes.map((n) => [n.id, n]));
      for (const conn of connections) {
        const src = nodeById.get(conn.sourceNodeId);
        const tgt = nodeById.get(conn.targetNodeId);
        const srcRate =
          (src?.metrics?.networkIn || 0) + (src?.metrics?.networkOut || 0);
        const tgtRate =
          (tgt?.metrics?.networkIn || 0) + (tgt?.metrics?.networkOut || 0);
        const throughput = Math.max(srcRate, tgtRate);
        if (throughput > 0) {
          conn.throughput = throughput;
          conn.bandwidth = throughput;
        }
      }
    }

    // ── Build clusters ─────────────────────────────────────────────────
    const clusterMap = new Map<
      string,
      { id: string; name: string; region: string; nodeIds: string[]; podCount: number; serviceCount: number; ingressCount: number }
    >();
    for (const kn of k8sRows) {
      if (!clusterMap.has(kn.cluster_id)) {
        clusterMap.set(kn.cluster_id, {
          id: kn.cluster_id,
          name: kn.cluster_name,
          region: kn.region || "default",
          nodeIds: [],
          podCount: 0,
          serviceCount: 0,
          ingressCount: 0,
        });
      }
      clusterMap.get(kn.cluster_id)!.nodeIds.push(`k8s-${kn.id}`);
    }
    // Add pod/service/ingress counts per cluster
    for (const pod of podRows) {
      const c = clusterMap.get(pod.cluster_id);
      if (c) c.podCount++;
    }
    for (const svc of svcRows) {
      const c = clusterMap.get(svc.cluster_id);
      if (c) c.serviceCount++;
    }
    for (const ing of ingressRows) {
      const c = clusterMap.get(ing.cluster_id);
      if (c) c.ingressCount++;
    }

    const clusters = Array.from(clusterMap.values()).map((c) => ({
      id: c.id,
      name: c.name,
      region: c.region,
      nodeIds: c.nodeIds,
      podCount: c.podCount,
      serviceCount: c.serviceCount,
      ingressCount: c.ingressCount,
      status: c.nodeIds.every(
        (id) => allNodes.find((n) => n.id === id)?.status === "healthy",
      )
        ? "healthy"
        : "degraded",
    }));

    // ── Summary ───────────────────────────────────────────────────────────
    const healthyNodes = allNodes.filter((n) => n.status === "healthy").length;
    const degradedNodes = allNodes.filter((n) => n.status === "degraded").length;
    const downNodes = allNodes.filter((n) => n.status === "down").length;
    const activeConnections = connections.filter((c) => c.status === "active").length;

    return {
      nodes: allNodes,
      connections,
      clusters,
      summary: {
        totalNodes: allNodes.length,
        healthyNodes,
        degradedNodes,
        downNodes,
        totalConnections: connections.length,
        activeConnections,
        avgLatency: 0,
        avgPacketLoss: 0,
        // K8S-specific summary
        k8s: {
          pods: podRows.length,
          services: svcRows.length,
          ingresses: ingressRows.length,
          nodes: k8sRows.length,
        },
      },
      generatedAt: now,
    };
  }
}
