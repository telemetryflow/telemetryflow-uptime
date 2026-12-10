import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { GetPodLogsQuery } from "../queries/GetPodLogs.query";
import { PodLogsResponseDto, PodLogLineDto } from "../dto/PodLogsResponse.dto";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

interface RawLogRow {
  timestamp: string;
  namespace: string;
  pod_name: string;
  container_name: string;
  node_name: string;
  deployment_name: string;
  log_line: string;
}

@QueryHandler(GetPodLogsQuery)
export class GetPodLogsHandler implements IQueryHandler<GetPodLogsQuery> {
  private readonly logger = new Logger(GetPodLogsHandler.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  async execute(query: GetPodLogsQuery): Promise<PodLogsResponseDto> {
    const {
      clusterId,
      organizationId,
      from,
      to,
      limit,
      namespace,
      podName,
      containerName,
      nodeName,
      deploymentName,
      search,
    } = query;

    const safeLimit = Math.min(Math.max(1, limit), 5000);
    const fromIso = from.toISOString();
    const toIso = to.toISOString();

    try {
      // Query all 3 sources in parallel: kubernetes_pod_logs, kubernetes_events, main logs table
      const [podLogResults, eventResults, mainLogResults] = await Promise.all([
        this.queryPodLogs(clusterId, organizationId, fromIso, toIso, safeLimit, namespace, podName, containerName, nodeName, deploymentName, search),
        this.queryEvents(clusterId, organizationId, fromIso, toIso, safeLimit, namespace, podName),
        this.queryMainLogs(organizationId, fromIso, toIso, safeLimit, podName, namespace),
      ]);

      // Merge and sort by timestamp, deduplicate, take top N
      const allLogs = [...podLogResults, ...eventResults, ...mainLogResults];
      allLogs.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

      // Deduplicate by timestamp + logLine
      const seen = new Set<string>();
      const deduped = allLogs.filter((l) => {
        const key = `${l.timestamp}|${l.logLine.slice(0, 100)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const logs = deduped.slice(0, safeLimit);

      return { logs, total: logs.length, from: fromIso, to: toIso };
    } catch (err) {
      this.logger.error(`GetPodLogsHandler failed for cluster ${clusterId}: ${err}`);
      return { logs: [], total: 0, from: fromIso, to: toIso };
    }
  }

  /** Source 1: kubernetes_pod_logs table (TFO Agent pod log collector) */
  private async queryPodLogs(
    clusterId: string, organizationId: string,
    fromIso: string, toIso: string, limit: number,
    namespace?: string, podName?: string, containerName?: string,
    nodeName?: string, deploymentName?: string, search?: string,
  ): Promise<PodLogLineDto[]> {
    const table = this.clickhouse.qualifyTable("kubernetes_pod_logs");
    // Every user-supplied value is bound as a ClickHouse query parameter — never
    // string-interpolated — so no filter can break out of the WHERE clause.
    const params: Record<string, unknown> = {
      clusterId,
      organizationId,
      fromIso,
      toIso,
      limit,
    };
    const conditions: string[] = [
      `cluster_id = {clusterId:String}`,
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromIso:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toIso:String}, 3)`,
    ];

    if (namespace)      { conditions.push(`namespace = {namespace:String}`); params.namespace = namespace; }
    if (podName)        { conditions.push(`pod_name = {podName:String}`); params.podName = podName; }
    if (containerName)  { conditions.push(`container_name = {containerName:String}`); params.containerName = containerName; }
    if (nodeName)       { conditions.push(`node_name = {nodeName:String}`); params.nodeName = nodeName; }
    if (deploymentName) { conditions.push(`deployment_name = {deploymentName:String}`); params.deploymentName = deploymentName; }
    if (search)         { conditions.push(`log_line LIKE concat('%', {search:String}, '%')`); params.search = search; }

    try {
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT toString(timestamp) AS timestamp, namespace, pod_name, container_name,
                 node_name, deployment_name, log_line
          FROM ${table}
          WHERE ${conditions.join(" AND ")}
          ORDER BY timestamp ASC LIMIT {limit:UInt32}`,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as RawLogRow[];
      return rows.map((r) => ({
        timestamp: r.timestamp, namespace: r.namespace, podName: r.pod_name,
        containerName: r.container_name, nodeName: r.node_name,
        deploymentName: r.deployment_name, logLine: r.log_line,
      }));
    } catch {
      return [];
    }
  }

  /** Source 2: kubernetes_events table (K8S events for the pod) */
  private async queryEvents(
    clusterId: string, organizationId: string,
    fromIso: string, toIso: string, limit: number,
    namespace?: string, podName?: string,
  ): Promise<PodLogLineDto[]> {
    const table = this.clickhouse.qualifyTable("kubernetes_events");
    const params: Record<string, unknown> = {
      clusterId,
      organizationId,
      fromIso,
      toIso,
      limit,
    };
    const conditions: string[] = [
      `cluster_id = {clusterId:String}`,
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromIso:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toIso:String}, 3)`,
    ];

    if (namespace) { conditions.push(`namespace = {namespace:String}`); params.namespace = namespace; }
    if (podName)   { conditions.push(`involved_name = {podName:String}`); params.podName = podName; }

    try {
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT toString(timestamp) AS timestamp, namespace, involved_name, involved_kind,
                 type, reason, message, source
          FROM ${table}
          WHERE ${conditions.join(" AND ")}
          ORDER BY timestamp ASC LIMIT {limit:UInt32}`,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      return rows.map((r) => ({
        timestamp: r.timestamp,
        namespace: r.namespace,
        podName: r.involved_name ?? "",
        containerName: "",
        nodeName: "",
        deploymentName: "",
        logLine: `[${r.type}] ${r.involved_kind}/${r.involved_name}: ${r.reason} - ${r.message}`,
      }));
    } catch {
      return [];
    }
  }

  /** Source 3: main logs table (OTEL/FluentBit ingested logs matching pod name) */
  private async queryMainLogs(
    organizationId: string,
    fromIso: string, toIso: string, limit: number,
    podName?: string, namespace?: string,
  ): Promise<PodLogLineDto[]> {
    if (!podName) return [];

    const table = this.clickhouse.qualifyTable("logs");
    const params: Record<string, unknown> = {
      organizationId,
      fromIso,
      toIso,
      limit,
      podName,
    };
    const conditions: string[] = [
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromIso:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toIso:String}, 3)`,
      `(body LIKE concat('%', {podName:String}, '%') OR resource_attributes['k8s.pod.name'] = {podName:String})`,
    ];

    if (namespace) {
      conditions.push(
        `(resource_attributes['k8s.namespace.name'] = {namespace:String} OR body LIKE concat('%', {namespace:String}, '%'))`,
      );
      params.namespace = namespace;
    }

    try {
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT toString(timestamp) AS timestamp, service_name, severity_text, body,
                 resource_attributes['k8s.namespace.name'] AS ns,
                 resource_attributes['k8s.pod.name'] AS pod,
                 resource_attributes['k8s.container.name'] AS container,
                 resource_attributes['k8s.node.name'] AS node
          FROM ${table}
          WHERE ${conditions.join(" AND ")}
          ORDER BY timestamp ASC LIMIT {limit:UInt32}`,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      return rows.map((r) => ({
        timestamp: r.timestamp,
        namespace: r.ns || namespace || "",
        podName: r.pod || podName || "",
        containerName: r.container || "",
        nodeName: r.node || "",
        deploymentName: "",
        logLine: `[${r.severity_text || "INFO"}] ${r.service_name}: ${r.body}`,
      }));
    } catch {
      return [];
    }
  }
}
