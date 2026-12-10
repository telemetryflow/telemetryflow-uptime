import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, In } from "typeorm";
import { ConfigService } from "@nestjs/config";
import { ClickHouseService } from "../../../../../shared/clickhouse/clickhouse.service";
import { VirtualMachineEntity } from "../../../../monitoring/vm/infrastructure/persistence/entities/VirtualMachine.entity";

export interface ReportSectionResult {
  type: string;
  title: string;
  metrics: Array<{
    label: string;
    value: number;
    unit: string;
    trend?: number;
    status?: "good" | "warning" | "critical";
  }>;
  charts: Array<{
    title: string;
    type: "timeseries" | "bar" | "gauge";
    unit?: string;
    description?: string;
    signal?: string;
    query?: string;
    series: Array<{
      name: string;
      data: Array<[number, number]>;
      color?: string;
    }>;
  }>;
  tables?: Array<{
    title: string;
    columns: Array<{ key: string; title: string }>;
    rows: Array<Record<string, unknown>>;
  }>;
}

@Injectable()
export class UtilizationSectionService {
  private readonly logger = new Logger(UtilizationSectionService.name);
  private readonly useMock: boolean;
  private readonly database: string;

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly configService: ConfigService,
    @InjectRepository(VirtualMachineEntity)
    private readonly vmRepo: Repository<VirtualMachineEntity>,
  ) {
    this.useMock =
      this.configService.get<string>("TELEMETRYFLOW_USE_MOCK", "false") ===
      "true";
    this.database = this.configService.get<string>(
      "CLICKHOUSE_DB",
      "telemetryflow_db",
    );
  }

  async generate(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    this.logger.log(
      `Generating utilization section for org ${organizationId} (useMock: ${this.useMock})`,
    );

    if (this.useMock) {
      return this.generateMockData(periodStart, periodEnd);
    }

    return this.generateRealData(
      organizationId,
      periodStart,
      periodEnd,
      filters,
    );
  }

  private async generateRealData(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);

    try {
      const qParams = {
        organizationId,
        periodStart: periodStart.toISOString().slice(0, 19).replace("T", " "),
        periodEnd: periodEnd.toISOString().slice(0, 19).replace("T", " "),
      };

      // Query VM metrics from vm_metrics_1h (AggregatingMergeTree)
      // Metric names: cpu.usage, memory.usedPercent, disk.usedPercent, network.bytesRecv, network.bytesSent
      const vmResult = await this.clickHouseService.getClient().query({
        query: `
          SELECT
            metric_name,
            hour,
            avgMerge(avg_value) AS avg_value,
            maxMerge(max_value) AS max_value,
            toString(vm_id) AS host_id
          FROM ${this.database}.vm_metrics_1h
          WHERE toString(organization_id) = {organizationId:String}
            AND hour >= {periodStart:DateTime}
            AND hour < {periodEnd:DateTime}
            AND metric_name IN ('cpu.usage', 'memory.usedPercent', 'disk.usedPercent', 'network.bytesRecv', 'network.bytesSent')
          GROUP BY metric_name, hour, vm_id
          ORDER BY hour ASC
        `,
        query_params: qParams,
        format: "JSONEachRow",
      });
      const vmMetrics: any[] = await vmResult.json();

      // Query Kubernetes node metrics from kubernetes_metrics_1h (AggregatingMergeTree)
      // Metric names: k8s.node.cpu.usage, k8s.node.memory.usage
      const k8sResult = await this.clickHouseService.getClient().query({
        query: `
          SELECT
            metric_name,
            hour,
            avgMerge(avg_value) AS avg_value,
            maxMerge(max_value) AS max_value,
            resource_name AS host_id
          FROM ${this.database}.kubernetes_metrics_1h
          WHERE toString(organization_id) = {organizationId:String}
            AND hour >= {periodStart:DateTime}
            AND hour < {periodEnd:DateTime}
            AND resource_type = 'node'
            AND metric_name IN ('k8s.node.cpu.usage', 'k8s.node.memory.usage')
          GROUP BY metric_name, hour, resource_name
          ORDER BY hour ASC
        `,
        query_params: qParams,
        format: "JSONEachRow",
      });
      const k8sMetrics: any[] = await k8sResult.json();

      // Resolve VM names from PostgreSQL (vm_id UUID → displayName/hostname/name)
      const vmIds = [
        ...new Set(vmMetrics.map((m) => m.host_id).filter(Boolean)),
      ];
      const vmNameMap = new Map<
        string,
        {
          name: string;
          hostname: string;
          id: string;
          tags: Record<string, string>;
        }
      >();
      if (vmIds.length > 0) {
        const vms = await this.vmRepo.find({ where: { id: In(vmIds) } });
        vms.forEach((vm) => {
          vmNameMap.set(vm.id, {
            name:
              vm.displayName || vm.name || vm.hostname || vm.id.substring(0, 8),
            hostname: vm.hostname || vm.name || vm.id.substring(0, 8),
            id: vm.id,
            tags: vm.tags || {},
          });
        });
      }

      // Normalize k8s metric names to unify with VM naming, tag source type
      const normalizedK8s = k8sMetrics.map((m) => ({
        ...m,
        host_type: "k8s",
        metric_name:
          m.metric_name === "k8s.node.cpu.usage"
            ? "cpu.usage"
            : m.metric_name === "k8s.node.memory.usage"
              ? "memory.usedPercent"
              : m.metric_name,
      }));
      const taggedVmMetrics = vmMetrics.map((m) => ({ ...m, host_type: "vm" }));

      const allMetrics = [...taggedVmMetrics, ...normalizedK8s];

      // Group by type
      const cpuMetrics = allMetrics.filter(
        (m) => m.metric_name === "cpu.usage",
      );
      const memoryMetrics = allMetrics.filter(
        (m) => m.metric_name === "memory.usedPercent",
      );
      const diskMetrics = taggedVmMetrics.filter(
        (m) => m.metric_name === "disk.usedPercent",
      );
      const networkMetrics = taggedVmMetrics.filter(
        (m) =>
          m.metric_name === "network.bytesRecv" ||
          m.metric_name === "network.bytesSent",
      );

      const avgCPU = this.calculateAverage(cpuMetrics, "avg_value");
      const avgMemory = this.calculateAverage(memoryMetrics, "avg_value");
      const avgDisk = this.calculateAverage(diskMetrics, "avg_value");
      const totalNetBytes = networkMetrics.reduce(
        (s, m) => s + Number(m.avg_value || 0),
        0,
      );
      const avgNetwork = Math.round((totalNetBytes / 1024 / 1024) * 10) / 10;

      const peakCPU = this.calculateMax(cpuMetrics, "max_value");
      const peakMemory = this.calculateMax(memoryMetrics, "max_value");
      const peakDisk = this.calculateMax(diskMetrics, "max_value");
      const activeHosts = new Set(cpuMetrics.map((m) => m.host_id)).size;

      // Time series
      const cpuTimeSeries = this.buildTimeSeries(
        cpuMetrics,
        "avg_value",
        points,
        periodStart,
        periodEnd,
      );
      const memoryTimeSeries = this.buildTimeSeries(
        memoryMetrics,
        "avg_value",
        points,
        periodStart,
        periodEnd,
      );
      const diskTimeSeries = this.buildTimeSeries(
        diskMetrics,
        "avg_value",
        points,
        periodStart,
        periodEnd,
      );

      // Host table (VMs + K8s nodes combined, with resolved names)
      const hostMap = new Map<
        string,
        {
          host: string;
          host_sub: string;
          type: string;
          tags: string[];
          cpu: number[];
          memory: number[];
          disk: number[];
          networkIn: number;
          networkOut: number;
        }
      >();

      allMetrics.forEach((m) => {
        const hostId = m.host_id || "unknown";
        if (!hostMap.has(hostId)) {
          const isVm = m.host_type === "vm";
          const vmInfo = vmNameMap.get(hostId);
          const registeredName = isVm
            ? vmInfo?.name || hostId.substring(0, 8)
            : hostId; // K8s node name is already readable
          const shortId = hostId.length >= 8 ? hostId.substring(0, 8) : hostId;
          const displayHost = `${registeredName} (${shortId})`;
          const hostSub = `id: ${hostId}`;
          const tags = isVm
            ? Object.entries(vmInfo?.tags || {}).map(([k, v]) =>
                v ? `${k}:${v}` : k,
              )
            : [];
          hostMap.set(hostId, {
            host: displayHost,
            host_sub: hostSub,
            type: isVm ? "VM" : "K8S",
            tags,
            cpu: [],
            memory: [],
            disk: [],
            networkIn: 0,
            networkOut: 0,
          });
        }
        const h = hostMap.get(hostId)!;
        if (m.metric_name === "cpu.usage") h.cpu.push(Number(m.avg_value || 0));
        else if (m.metric_name === "memory.usedPercent")
          h.memory.push(Number(m.avg_value || 0));
        else if (m.metric_name === "disk.usedPercent")
          h.disk.push(Number(m.avg_value || 0));
        else if (m.metric_name === "network.bytesRecv")
          h.networkIn += Number(m.avg_value || 0);
        else if (m.metric_name === "network.bytesSent")
          h.networkOut += Number(m.avg_value || 0);
      });

      const serviceRows = Array.from(hostMap.values())
        .slice(0, 10)
        .map((h) => ({
          service: h.host,
          service_sub: h.host_sub,
          service_tags: h.tags,
          type: h.type,
          cpu:
            h.cpu.length > 0
              ? (h.cpu.reduce((a, b) => a + b, 0) / h.cpu.length).toFixed(1)
              : "0.0",
          memory:
            h.memory.length > 0
              ? (h.memory.reduce((a, b) => a + b, 0) / h.memory.length).toFixed(
                  1,
                )
              : "0.0",
          disk:
            h.disk.length > 0
              ? (h.disk.reduce((a, b) => a + b, 0) / h.disk.length).toFixed(1)
              : "0.0",
          networkIn: Math.round(h.networkIn),
          networkOut: Math.round(h.networkOut),
        }));

      return {
        type: "utilization",
        title: "System Utilization",
        metrics: [
          {
            label: "Avg CPU Usage",
            value: avgCPU,
            unit: "%",
            status: avgCPU > 80 ? "critical" : avgCPU > 60 ? "warning" : "good",
          },
          {
            label: "Avg Memory Usage",
            value: avgMemory,
            unit: "%",
            status:
              avgMemory > 80 ? "critical" : avgMemory > 60 ? "warning" : "good",
          },
          {
            label: "Disk Usage",
            value: avgDisk,
            unit: "%",
            status:
              avgDisk > 80 ? "critical" : avgDisk > 70 ? "warning" : "good",
          },
          {
            label: "Network",
            value: avgNetwork,
            unit: "MB",
            status: "good",
          },
          {
            label: "Peak CPU",
            value: peakCPU,
            unit: "%",
            status:
              peakCPU > 90 ? "critical" : peakCPU > 80 ? "warning" : "good",
          },
          {
            label: "Peak Memory",
            value: peakMemory,
            unit: "%",
            status:
              peakMemory > 90
                ? "critical"
                : peakMemory > 80
                  ? "warning"
                  : "good",
          },
          {
            label: "Peak Disk",
            value: peakDisk,
            unit: "%",
            status:
              peakDisk > 90 ? "critical" : peakDisk > 85 ? "warning" : "good",
          },
          {
            label: "Active Hosts",
            value: activeHosts,
            unit: "",
            status: "good",
          },
        ],
        charts: [
          {
            title: "CPU & Memory Trends",
            type: "timeseries",
            unit: "%",
            description:
              "Average CPU and memory usage (%) across all hosts over the report period",
            signal: "infrastructure",
            query:
              "FETCH metrics WHERE metric_name IN ('cpu.usage', 'memory.usedPercent') AGGREGATE avg(value) GROUP BY host_id INTERVAL {{interval}}",
            series: [
              { name: "CPU Usage", data: cpuTimeSeries },
              { name: "Memory Usage", data: memoryTimeSeries },
            ],
          },
          {
            title: "Disk Usage",
            type: "timeseries",
            unit: "%",
            description:
              "Average disk utilization (%) across all hosts over the report period",
            signal: "infrastructure",
            query:
              "FETCH metrics WHERE metric_name = 'disk.usedPercent' AGGREGATE avg(value) GROUP BY host_id INTERVAL {{interval}}",
            series: [{ name: "Disk Usage", data: diskTimeSeries }],
          },
        ],
        tables: [
          {
            title: "Top Resource Consumers",
            columns: [
              { key: "service", title: "Host / Node" },
              { key: "type", title: "Type" },
              { key: "cpu", title: "CPU %" },
              { key: "memory", title: "Memory %" },
              { key: "disk", title: "Disk %" },
              { key: "networkIn", title: "Network In" },
              { key: "networkOut", title: "Network Out" },
            ],
            rows: serviceRows,
          },
        ],
      };
    } catch (error) {
      this.logger.error(
        `Failed to query utilization data: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  private calculateAverage(data: any[], field: string): number {
    if (data.length === 0) return 0;
    const sum = data.reduce((acc, row) => acc + Number(row[field] || 0), 0);
    return Math.round((sum / data.length) * 10) / 10;
  }

  private calculateMax(data: any[], field: string): number {
    if (data.length === 0) return 0;
    return Math.max(...data.map((row) => Number(row[field] || 0)));
  }

  private buildTimeSeries(
    data: any[],
    valueField: string,
    points: number,
    periodStart: Date,
    periodEnd: Date,
  ): [number, number][] {
    if (data.length === 0) {
      const duration = periodEnd.getTime() - periodStart.getTime();
      const interval = duration / points;
      return Array.from({ length: points }, (_, i) => [
        periodStart.getTime() + i * interval,
        0,
      ]);
    }

    // Group by hour timestamp
    const hourMap = new Map<number, number[]>();
    data.forEach((row) => {
      const timestamp = new Date(row.hour).getTime();
      const value = Number(row[valueField] || 0);
      if (!hourMap.has(timestamp)) {
        hourMap.set(timestamp, []);
      }
      hourMap.get(timestamp)!.push(value);
    });

    // Convert to array and sort by timestamp
    const sortedData = Array.from(hourMap.entries())
      .map(([timestamp, values]) => {
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        return [timestamp, avg] as [number, number];
      })
      .sort((a, b) => a[0] - b[0]);

    return sortedData;
  }

  private generateMockData(
    periodStart: Date,
    periodEnd: Date,
  ): ReportSectionResult {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);
    const interval = duration / points;

    return {
      type: "utilization",
      title: "System Utilization",
      metrics: [
        {
          label: "Avg CPU Usage",
          value: 42.3,
          unit: "%",
          trend: -2.1,
          status: "good",
        },
        {
          label: "Avg Memory Usage",
          value: 61.7,
          unit: "%",
          trend: 3.4,
          status: "warning",
        },
        {
          label: "Disk Usage",
          value: 73.2,
          unit: "%",
          trend: 1.8,
          status: "warning",
        },
        {
          label: "Network Throughput",
          value: 850,
          unit: "Mbps",
          trend: 5.2,
          status: "good",
        },
        { label: "Peak CPU", value: 87.4, unit: "%", status: "warning" },
        {
          label: "Peak Memory",
          value: 78.5,
          unit: "%",
          trend: 4.1,
          status: "warning",
        },
        {
          label: "Peak Disk",
          value: 81.3,
          unit: "%",
          trend: 2.2,
          status: "warning",
        },
        {
          label: "Active Hosts",
          value: 24,
          unit: "",
          status: "good",
        },
      ],
      charts: [
        {
          title: "CPU & Memory Trends",
          type: "timeseries",
          unit: "%",
          description:
            "Average CPU and memory usage (%) across all hosts over the report period",
          signal: "infrastructure",
          query:
            "FETCH metrics WHERE metric_name IN ('cpu.usage', 'memory.usedPercent') AGGREGATE avg(value) GROUP BY host_id INTERVAL {{interval}}",
          series: [
            {
              name: "CPU Usage",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    35 + Math.random() * 20 + Math.sin(i / 6) * 10,
                  ] as [number, number],
              ),
            },
            {
              name: "Memory Usage",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    55 + Math.random() * 15 + Math.cos(i / 8) * 8,
                  ] as [number, number],
              ),
            },
          ],
        },
        {
          title: "Disk Usage",
          type: "timeseries",
          unit: "%",
          description:
            "Average disk utilization (%) across all hosts over the report period",
          signal: "infrastructure",
          query:
            "FETCH metrics WHERE metric_name = 'disk.usedPercent' AGGREGATE avg(value) GROUP BY host_id INTERVAL {{interval}}",
          series: [
            {
              name: "Disk Usage",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    70 + Math.random() * 8 + i * 0.02,
                  ] as [number, number],
              ),
            },
          ],
        },
      ],
      tables: [
        {
          title: "Top Resource Consumers",
          columns: [
            { key: "service", title: "Host / Node" },
            { key: "type", title: "Type" },
            { key: "cpu", title: "CPU %" },
            { key: "memory", title: "Memory %" },
            { key: "disk", title: "Disk %" },
            { key: "networkIn", title: "Network In" },
            { key: "networkOut", title: "Network Out" },
          ],
          rows: [
            {
              service: "tfo-container (115882c7)",
              service_sub: "id: 115882c7-94ac-4d58-a949-92337ddf2f11",
              service_tags: ["env:production", "region:east-us"],
              type: "VM",
              cpu: 68.2,
              memory: 72.1,
              disk: 45.3,
              networkIn: 6432102,
              networkOut: 3218944,
            },
            {
              service: "prod-k8s-node-01 (a3f8b2c1)",
              service_sub: "id: a3f8b2c1-1a2b-3c4d-5e6f-7890abcdef01",
              service_tags: ["cluster:prod", "zone:us-east-1a"],
              type: "K8S",
              cpu: 55.4,
              memory: 64.8,
              disk: 32.1,
              networkIn: 4819200,
              networkOut: 2409600,
            },
            {
              service: "web-server-02 (b7c92e1d)",
              service_sub: "id: b7c92e1d-2345-6789-abcd-ef0123456789",
              service_tags: ["env:production", "role:web"],
              type: "VM",
              cpu: 45.1,
              memory: 58.3,
              disk: 28.7,
              networkIn: 3291648,
              networkOut: 1908736,
            },
            {
              service: "db-primary-01 (c4d5e6f7)",
              service_sub: "id: c4d5e6f7-3456-789a-bcde-f01234567890",
              service_tags: ["env:production", "role:database"],
              type: "VM",
              cpu: 32.8,
              memory: 81.4,
              disk: 67.2,
              networkIn: 2097152,
              networkOut: 1048576,
            },
            {
              service: "prod-k8s-node-02 (d8e9f0a1)",
              service_sub: "id: d8e9f0a1-4567-89ab-cdef-012345678901",
              service_tags: ["cluster:prod", "zone:us-east-1b"],
              type: "K8S",
              cpu: 28.6,
              memory: 52.7,
              disk: 15.4,
              networkIn: 1572864,
              networkOut: 786432,
            },
          ],
        },
      ],
    };
  }
}
