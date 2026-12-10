import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { AgentHeartbeatReceivedEvent } from "@/modules/monitoring/agent/domain/events";
import { VirtualMachineEntity } from "../../infrastructure/persistence/entities";
import { OrganizationEntity } from "@/modules/tenancy/infrastructure/persistence/entities/Organization.entity";
import {
  ClickHouseService,
  VMMetricRecord,
  NetworkMapTrafficRecord,
} from "@/shared/clickhouse/clickhouse.service";

/**
 * Listens to every agent heartbeat and:
 * 1. Upserts a VirtualMachine record in PostgreSQL (stable identity via host_id)
 * 2. Inserts flattened metrics into ClickHouse vm_metrics table
 *
 * VM lookup priority:
 *   1. host_id  — OS-level hardware ID (machine-id / BIOS UUID); survives agent restarts
 *   2. agent_id — backward-compatible fallback for agents pre-1.1.7 or without host_id
 *   3. create   — first-time registration
 */
@EventsHandler(AgentHeartbeatReceivedEvent)
export class SyncVMFromHeartbeatHandler implements IEventHandler<AgentHeartbeatReceivedEvent> {
  private readonly logger = new Logger(SyncVMFromHeartbeatHandler.name);
  private readonly orgRegionCache = new Map<string, string | null>();

  constructor(
    @InjectRepository(VirtualMachineEntity)
    private readonly vmRepository: Repository<VirtualMachineEntity>,
    @InjectRepository(OrganizationEntity)
    private readonly orgRepository: Repository<OrganizationEntity>,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async handle(event: AgentHeartbeatReceivedEvent): Promise<void> {
    let vm: VirtualMachineEntity;
    try {
      vm = await this.upsertVM(event);
    } catch (error) {
      this.logger.error(
        `Failed to sync VM from agent heartbeat '${event.agentId}': ${error.message}`,
        error.stack,
      );
      return;
    }

    // ClickHouse writes are fire-and-forget — CH backpressure must not fail heartbeat processing
    this.insertMetrics(vm.id, event).catch((error) => {
      this.logger.error(
        `Failed to sync VM from agent heartbeat '${event.agentId}': ${error.message}`,
        error.stack,
      );
    });
    this.forwardLogsToUnifiedTable(vm, event).catch(() => {
      // Non-fatal dual-write
    });
    // Feed the Network Map node-traffic table (keyed by vm.id = topology node_id).
    // Fire-and-forget — CH backpressure must not fail heartbeat processing.
    this.insertNodeTraffic(vm, event).catch((error) => {
      this.logger.error(
        `Failed to sync network_map_traffic for agent '${event.agentId}': ${error.message}`,
        error.stack,
      );
    });
  }

  /**
   * Write a single per-node traffic row into network_map_traffic so the Network Map
   * node-detail panels (GetNodeTraffic) have real data. The topology handler builds
   * VM nodes with node_id = virtual_machines.id, so we key on vm.id here.
   *
   * network_in/out are stored as instantaneous byte rates (bytes/s) summed across
   * interfaces — matching the "Network I/O rate" semantics of the node-detail chart.
   */
  private async insertNodeTraffic(
    vm: VirtualMachineEntity,
    event: AgentHeartbeatReceivedEvent,
  ): Promise<void> {
    const m = event.metrics as Record<string, any>;
    const si = m?.systemInfo || m?.system_info;

    const cpuUsage =
      m?.cpu?.usage ?? (si?.cpuUsage != null ? Number(si.cpuUsage) : null);
    const memUsage =
      m?.memory?.usedPercent ??
      (si?.memoryUsage != null ? Number(si.memoryUsage) : null);
    const diskUsage =
      m?.disk?.[0]?.usedPercent ??
      (si?.diskUsage != null ? Number(si.diskUsage) : null);

    // Prefer the agent's top-level byte rates (bytes/s) — the heartbeat only
    // carries rates at the global systemInfo level (networkBytesRecvRate/SentRate),
    // not per-interface. Fall back to summing cumulative interface bytes when the
    // agent did not compute rates (pre-rate agents).
    let networkIn: number | null = null;
    let networkOut: number | null = null;
    if (si?.networkBytesRecvRate != null || si?.networkBytesSentRate != null) {
      networkIn =
        si?.networkBytesRecvRate != null ? Number(si.networkBytesRecvRate) : null;
      networkOut =
        si?.networkBytesSentRate != null ? Number(si.networkBytesSentRate) : null;
    } else {
      const nets: any[] = m?.network || this.extractNetworkFromSi(si);
      for (const net of nets) {
        const inVal = net.bytesRecvRate ?? net.bytesRecv;
        const outVal = net.bytesSentRate ?? net.bytesSent;
        if (inVal != null) networkIn = (networkIn ?? 0) + Number(inVal);
        if (outVal != null) networkOut = (networkOut ?? 0) + Number(outVal);
      }
    }

    const activeConnections =
      m?.network?.connections ??
      si?.tcpConnectionsEstablished ??
      si?.tcpEstablished ??
      null;

    const chTimestamp = new Date()
      .toISOString()
      .replace("T", " ")
      .replace("Z", "");

    const record: NetworkMapTrafficRecord = {
      timestamp: chTimestamp,
      node_id: vm.id,
      node_name: vm.hostname || vm.name || `agent-${event.agentId.substring(0, 8)}`,
      node_type: si?.isContainer ? "container" : "vm",
      cpu_usage: cpuUsage != null ? Number(cpuUsage) : null,
      memory_usage: memUsage != null ? Number(memUsage) : null,
      disk_usage: diskUsage != null ? Number(diskUsage) : null,
      network_in: networkIn,
      network_out: networkOut,
      active_connections:
        activeConnections != null ? Number(activeConnections) : null,
      request_rate: null,
      error_rate: null,
      organization_id: event.organizationId,
      workspace_id: event.workspaceId || null,
      cluster: null,
      namespace: null,
      metadata: "{}",
    };

    await this.clickhouse.insertNetworkMapTraffic([record]);
  }

  /**
   * Find or create a VirtualMachine record linked to this agent.
   */
  private async upsertVM(
    event: AgentHeartbeatReceivedEvent,
  ): Promise<VirtualMachineEntity> {
    const m = event.metrics as Record<string, any>;
    const si = m?.systemInfo || m?.system_info;
    const labels = event.labels || {};

    // Extract OS-level host identifier (gopsutil HostID sent by TFO-Agent).
    // Supports both camelCase (Go JSON default) and snake_case variants.
    const hostId: string | undefined =
      si?.hostId || si?.host_id || si?.HostID || undefined;

    // --- 3-step stable VM lookup ---
    let vm: VirtualMachineEntity | null = null;

    // Step 1: look up by host_id (hardware-stable, survives agent UUID changes)
    if (hostId) {
      vm = await this.vmRepository.findOne({
        where: {
          hostId,
          organizationId: event.organizationId,
          deletedAt: IsNull(),
        },
      });
      if (vm) {
        // Reconcile agent_id in case it changed (e.g. agent redeployed with new UUID)
        if (vm.agentId !== event.agentId) {
          this.logger.log(
            `VM '${vm.name}' (${vm.id}) re-linked from agent '${vm.agentId}' → '${event.agentId}' via host_id match`,
          );
          vm.agentId = event.agentId;
        }
      }
    }

    // Step 2: fall back to agent_id (backward-compat for pre-1.1.7 agents without host_id)
    if (!vm) {
      vm = await this.vmRepository.findOne({
        where: { agentId: event.agentId, deletedAt: IsNull() },
      });
    }

    // Extract host info from metrics, systemInfo, or labels
    const hostname =
      si?.hostname || m?.hostname || `agent-${event.agentId.substring(0, 8)}`;
    const isContainer = si?.isContainer === true || si?.isContainer === "true";
    const containerRuntime = si?.containerRuntime;

    // Provider: prefer cloud provider, then agent labels.
    // Never fall back to containerRuntime (e.g. "containerd") — that is the container
    // engine, not the infrastructure provider. Agents on Rancher/k3s/RKE2 report the
    // correct provider ("rancher", "k3s") via detectCloudMetadata() in host.go once
    // TELEMETRYFLOW_HOST_ROOT is set correctly in the DaemonSet.
    const provider =
      si?.cloudProvider ||
      labels["cloud.provider"] ||
      labels["provider"] ||
      "other";

    // Region: prefer cloud region, then agent labels, then Organization → Region (from seed)
    const region =
      si?.cloudRegion ||
      labels["cloud.region"] ||
      labels["region"] ||
      (await this.resolveOrgRegion(event.organizationId));

    // Instance type: prefer cloud instance type, then agent labels.
    const instanceType =
      si?.cloudInstanceType ||
      labels["cloud.instance_type"] ||
      labels["instanceType"] ||
      undefined;

    const osType = this.detectOsType(si?.os || si?.platform || "");
    const osName = si?.platform || si?.os || undefined;
    const osVersion =
      si?.platformVersion || si?.platform_version || si?.osVersion || undefined;

    // Extract resource info
    const cpuCores =
      si?.cpuCores || si?.cpuPhysicalCores || m?.cpu?.cores || undefined;
    const memoryTotalBytes = si?.memoryTotal || m?.memory?.total;
    const memoryGb = memoryTotalBytes
      ? +(memoryTotalBytes / (1024 * 1024 * 1024)).toFixed(2)
      : undefined;
    const diskTotalBytes = si?.diskTotal || m?.disk?.[0]?.total;
    const diskGb = diskTotalBytes
      ? +(diskTotalBytes / (1024 * 1024 * 1024)).toFixed(2)
      : undefined;

    // Extract IP addresses from network interfaces
    const ipAddresses = this.extractIpAddresses(si);

    if (!vm) {
      // Step 3: create new VM record
      vm = this.vmRepository.create({
        name: hostname,
        hostname,
        provider,
        region,
        instanceType,
        status: "running",
        osType,
        osName,
        osVersion,
        cpuCores,
        memoryGb,
        diskGb,
        agentId: event.agentId,
        hostId,
        ipAddresses,
        labels: labels,
        tags: {},
        organizationId: event.organizationId,
        workspaceId: event.workspaceId,
        tenantId: event.tenantId,
        lastSeen: new Date(),
      });
      vm = await this.vmRepository.save(vm);
      this.logger.log(
        `Created VM '${vm.name}' (${vm.id}) for agent '${event.agentId}'` +
          (hostId ? ` [host_id: ${hostId}]` : ""),
      );
    } else {
      // Update existing VM
      vm.lastSeen = new Date();
      vm.status = "running";
      // Backfill host_id if the VM was created before 1.1.7 and now has one
      if (hostId && !vm.hostId) vm.hostId = hostId;
      if (cpuCores) vm.cpuCores = cpuCores;
      if (memoryGb) vm.memoryGb = memoryGb;
      if (diskGb) vm.diskGb = diskGb;
      if (hostname && hostname !== vm.hostname) vm.hostname = hostname;
      if (provider !== "other" && provider !== vm.provider)
        vm.provider = provider;
      if (region && region !== vm.region) vm.region = region;
      if (instanceType && instanceType !== vm.instanceType)
        vm.instanceType = instanceType;
      if (osName && osName !== vm.osName) vm.osName = osName;
      if (osVersion && osVersion !== vm.osVersion) vm.osVersion = osVersion;
      if (ipAddresses.length > 0) vm.ipAddresses = ipAddresses;
      if (labels && Object.keys(labels).length > 0) {
        vm.labels = { ...vm.labels, ...labels };
      }
      await this.vmRepository.save(vm);
    }

    return vm;
  }

  /**
   * Flatten agent metrics into individual VM metric rows and insert into ClickHouse.
   */
  private async insertMetrics(
    vmId: string,
    event: AgentHeartbeatReceivedEvent,
  ): Promise<void> {
    const m = event.metrics as Record<string, any>;
    const si = m?.systemInfo || m?.system_info;
    // Format timestamp for ClickHouse DateTime64(3): 'YYYY-MM-DD HH:mm:ss.SSS'
    const now = new Date();
    const chTimestamp = now.toISOString().replace("T", " ").replace("Z", "");
    const records: VMMetricRecord[] = [];

    const base = {
      timestamp: chTimestamp,
      vm_id: vmId,
      organization_id: event.organizationId,
      workspace_id: event.workspaceId,
      tenant_id: event.tenantId,
    };

    // --- CPU ---
    const cpu =
      m?.cpu ||
      (si
        ? { usage: si.cpuUsage, cores: si.cpuCores || si.cpuPhysicalCores }
        : null);
    if (cpu?.usage != null) {
      records.push({
        ...base,
        metric_name: "cpu.usage",
        value: cpu.usage,
        unit: "percent",
        labels: {},
      });
    }
    if (cpu?.cores != null) {
      records.push({
        ...base,
        metric_name: "cpu.cores",
        value: cpu.cores,
        unit: "count",
        labels: {},
      });
    }

    // --- Memory ---
    const mem =
      m?.memory ||
      (si
        ? {
            total: si.memoryTotal,
            used: si.memoryUsed,
            usedPercent: si.memoryUsage,
            free: si.memoryFree,
            available: si.memoryAvailable,
          }
        : null);
    if (mem?.usedPercent != null) {
      records.push({
        ...base,
        metric_name: "memory.usedPercent",
        value: mem.usedPercent,
        unit: "percent",
        labels: {},
      });
    }
    if (mem?.total != null) {
      records.push({
        ...base,
        metric_name: "memory.total",
        value: mem.total,
        unit: "bytes",
        labels: {},
      });
    }
    if (mem?.used != null) {
      records.push({
        ...base,
        metric_name: "memory.used",
        value: mem.used,
        unit: "bytes",
        labels: {},
      });
    }
    if (mem?.available != null) {
      records.push({
        ...base,
        metric_name: "memory.available",
        value: mem.available,
        unit: "bytes",
        labels: {},
      });
    }

    // --- Memory (extended) ---
    if (mem?.free != null) {
      records.push({
        ...base,
        metric_name: "memory.free",
        value: mem.free,
        unit: "bytes",
        labels: {},
      });
    }
    if (mem?.buffers != null) {
      records.push({
        ...base,
        metric_name: "memory.buffers",
        value: mem.buffers,
        unit: "bytes",
        labels: {},
      });
    }
    if (mem?.cached != null) {
      records.push({
        ...base,
        metric_name: "memory.cached",
        value: mem.cached,
        unit: "bytes",
        labels: {},
      });
    }
    if (si?.swapTotal != null) {
      records.push({
        ...base,
        metric_name: "memory.swap_total",
        value: si.swapTotal,
        unit: "bytes",
        labels: {},
      });
    }
    if (si?.swapUsed != null) {
      records.push({
        ...base,
        metric_name: "memory.swap_used",
        value: si.swapUsed,
        unit: "bytes",
        labels: {},
      });
    }

    // --- Disk ---
    const disks: any[] =
      m?.disk ||
      (si?.diskTotal != null
        ? [
            {
              path: "/",
              total: si.diskTotal,
              used: si.diskUsed,
              free: si.diskFree,
              usedPercent: si.diskUsage,
            },
          ]
        : []);
    for (const disk of disks) {
      const diskLabels = disk.path ? { path: disk.path } : {};
      if (disk.usedPercent != null)
        records.push({
          ...base,
          metric_name: "disk.usedPercent",
          value: disk.usedPercent,
          unit: "percent",
          labels: diskLabels,
        });
      if (disk.total != null)
        records.push({
          ...base,
          metric_name: "disk.total",
          value: disk.total,
          unit: "bytes",
          labels: diskLabels,
        });
      if (disk.used != null)
        records.push({
          ...base,
          metric_name: "disk.used",
          value: disk.used,
          unit: "bytes",
          labels: diskLabels,
        });
      if (disk.free != null)
        records.push({
          ...base,
          metric_name: "disk.free",
          value: disk.free,
          unit: "bytes",
          labels: diskLabels,
        });
      // Disk I/O (from node exporter / system collector)
      if (disk.readBytes != null)
        records.push({
          ...base,
          metric_name: "disk.readBytes",
          value: disk.readBytes,
          unit: "bytes",
          labels: diskLabels,
        });
      if (disk.writeBytes != null)
        records.push({
          ...base,
          metric_name: "disk.writeBytes",
          value: disk.writeBytes,
          unit: "bytes",
          labels: diskLabels,
        });
      if (disk.readOps != null)
        records.push({
          ...base,
          metric_name: "disk.readOps",
          value: disk.readOps,
          unit: "count",
          labels: diskLabels,
        });
      if (disk.writeOps != null)
        records.push({
          ...base,
          metric_name: "disk.writeOps",
          value: disk.writeOps,
          unit: "count",
          labels: diskLabels,
        });
      if (disk.ioTime != null)
        records.push({
          ...base,
          metric_name: "disk.ioTime",
          value: disk.ioTime,
          unit: "ms",
          labels: diskLabels,
        });
    }

    // --- Network ---
    const nets: any[] = m?.network || this.extractNetworkFromSi(si);
    for (const net of nets) {
      const netLabels = net.interface ? { interface: net.interface } : {};
      if (net.bytesRecv != null)
        records.push({
          ...base,
          metric_name: "network.bytesRecv",
          value: net.bytesRecv,
          unit: "bytes",
          labels: netLabels,
        });
      if (net.bytesSent != null)
        records.push({
          ...base,
          metric_name: "network.bytesSent",
          value: net.bytesSent,
          unit: "bytes",
          labels: netLabels,
        });
      if (net.packetsRecv != null)
        records.push({
          ...base,
          metric_name: "network.packetsRecv",
          value: net.packetsRecv,
          unit: "count",
          labels: netLabels,
        });
      if (net.packetsSent != null)
        records.push({
          ...base,
          metric_name: "network.packetsSent",
          value: net.packetsSent,
          unit: "count",
          labels: netLabels,
        });
      if (net.errorsIn != null)
        records.push({
          ...base,
          metric_name: "network.errorsIn",
          value: net.errorsIn,
          unit: "count",
          labels: netLabels,
        });
      if (net.errorsOut != null)
        records.push({
          ...base,
          metric_name: "network.errorsOut",
          value: net.errorsOut,
          unit: "count",
          labels: netLabels,
        });
      if (net.dropIn != null)
        records.push({
          ...base,
          metric_name: "network.dropIn",
          value: net.dropIn,
          unit: "count",
          labels: netLabels,
        });
      if (net.dropOut != null)
        records.push({
          ...base,
          metric_name: "network.dropOut",
          value: net.dropOut,
          unit: "count",
          labels: netLabels,
        });
      // Byte rates (bytes/s computed by agent)
      if (net.bytesRecvRate != null)
        records.push({
          ...base,
          metric_name: "network.bytesRecvRate",
          value: net.bytesRecvRate,
          unit: "bytes/s",
          labels: netLabels,
        });
      if (net.bytesSentRate != null)
        records.push({
          ...base,
          metric_name: "network.bytesSentRate",
          value: net.bytesSentRate,
          unit: "bytes/s",
          labels: netLabels,
        });
    }

    // --- TCP connection states (from heartbeat systemInfo tallies) ---
    // Surfaced by the Network → TCP Connection States graph (INF10023).
    const tcpStates: Array<[string, any]> = [
      ["established", si?.tcpConnectionsEstablished],
      ["time_wait", si?.tcpConnectionsTimeWait],
      ["close_wait", si?.tcpConnectionsCloseWait],
      ["listen", si?.tcpConnectionsListen],
      ["syn_sent", si?.tcpConnectionsSynSent],
      ["syn_recv", si?.tcpConnectionsSynRecv],
      ["fin_wait1", si?.tcpConnectionsFinWait1],
      ["fin_wait2", si?.tcpConnectionsFinWait2],
      ["last_ack", si?.tcpConnectionsLastAck],
      ["closing", si?.tcpConnectionsClosing],
    ];
    for (const [state, value] of tcpStates) {
      if (value != null) {
        records.push({
          ...base,
          metric_name: "network.tcpConnectionStates",
          value: Number(value),
          unit: "count",
          labels: { state },
        });
      }
    }
    if (si?.tcpRetransmits != null) {
      records.push({
        ...base,
        metric_name: "network.tcpRetransmits",
        value: Number(si.tcpRetransmits),
        unit: "count",
        labels: {},
      });
    }

    // --- Conntrack (nf_conntrack table) — INF10021 ---
    if (si?.conntrackEntries != null) {
      records.push({
        ...base,
        metric_name: "network.conntrackEntries",
        value: Number(si.conntrackEntries),
        unit: "count",
        labels: {},
      });
    }
    if (si?.conntrackLimit != null) {
      records.push({
        ...base,
        metric_name: "network.conntrackLimit",
        value: Number(si.conntrackLimit),
        unit: "count",
        labels: {},
      });
    }

    // --- Sockstat (/proc/net/sockstat) — INF10022 ---
    const sockstat: Array<[string, any]> = [
      ["network.sockstatTcpInuse", si?.sockstatTcpInuse],
      ["network.sockstatTcpTimeWait", si?.sockstatTcpTimeWait],
      ["network.sockstatUdpInuse", si?.sockstatUdpInuse],
      ["network.sockstatSocketsUsed", si?.sockstatSocketsUsed],
    ];
    for (const [metricName, value] of sockstat) {
      if (value != null) {
        records.push({
          ...base,
          metric_name: metricName,
          value: Number(value),
          unit: "count",
          labels: {},
        });
      }
    }

    // --- Load Average ---
    const loadAvg =
      m?.loadAvg ||
      (si?.loadAvg1 != null
        ? { load1: si.loadAvg1, load5: si.loadAvg5, load15: si.loadAvg15 }
        : null);
    if (loadAvg?.load1 != null) {
      records.push({
        ...base,
        metric_name: "load.1m",
        value: loadAvg.load1,
        unit: "",
        labels: {},
      });
    }
    if (loadAvg?.load5 != null) {
      records.push({
        ...base,
        metric_name: "load.5m",
        value: loadAvg.load5,
        unit: "",
        labels: {},
      });
    }
    if (loadAvg?.load15 != null) {
      records.push({
        ...base,
        metric_name: "load.15m",
        value: loadAvg.load15,
        unit: "",
        labels: {},
      });
    }

    if (records.length > 0) {
      await this.clickhouse.insertVMMetrics(records);
      this.logger.debug(
        `Inserted ${records.length} VM metrics for VM '${vmId}' (agent '${event.agentId}')`,
      );
    }
  }

  /**
   * Forward agent heartbeat and VM metrics summary to the unified logs table.
   * Non-fatal — metric insertion is the primary write path.
   */
  private async forwardLogsToUnifiedTable(
    vm: VirtualMachineEntity,
    event: AgentHeartbeatReceivedEvent,
  ): Promise<void> {
    const m = event.metrics as Record<string, any>;
    const si = m?.systemInfo || m?.system_info;
    const now = new Date().toISOString().replace("T", " ").replace("Z", "");

    const cpu = m?.cpu || (si ? { usage: si.cpuUsage } : null);
    const mem =
      m?.memory || (si ? { total: si.memoryTotal, used: si.memoryUsed } : null);
    const cpuPct = cpu?.usage != null ? Number(cpu.usage).toFixed(1) : "N/A";
    const memPct =
      mem?.total && mem?.used
        ? ((mem.used / mem.total) * 100).toFixed(1)
        : "N/A";

    const status = event.status || "HEALTHY";
    const hostname =
      vm.hostname || vm.name || `agent-${event.agentId.substring(0, 8)}`;

    const base = {
      timestamp: now,
      organization_id: event.organizationId,
      workspace_id: event.workspaceId,
      tenant_id: event.tenantId || "",
    };

    // Agent heartbeat log
    try {
      await this.clickhouse.insertAgentLogsToMainLogs([
        {
          ...base,
          agent_id: event.agentId,
          hostname,
          status,
          message: `Agent heartbeat: status=${status}, host=${hostname}`,
        },
      ]);
    } catch {
      // Non-fatal
    }

    // Infrastructure metrics summary log
    try {
      await this.clickhouse.insertInfraLogsToMainLogs([
        {
          ...base,
          vm_id: vm.id,
          hostname,
          event: "heartbeat",
          message: `VM sync: ${hostname}, cpu=${cpuPct}%, memory=${memPct}%`,
        },
      ]);
    } catch {
      // Non-fatal
    }
  }

  private extractNetworkFromSi(si: any): any[] {
    if (!si) return [];
    if (si.networkInterfaces?.length) {
      return si.networkInterfaces.map((n: any) => ({
        interface: n.name,
        bytesRecv: n.bytesRecv,
        bytesSent: n.bytesSent,
        packetsRecv: n.packetsRecv,
        packetsSent: n.packetsSent,
        errorsIn: n.errIn ?? n.errorsIn,
        errorsOut: n.errOut ?? n.errorsOut,
        dropIn: n.dropIn,
        dropOut: n.dropOut,
        bytesRecvRate: n.bytesRecvRate,
        bytesSentRate: n.bytesSentRate,
      }));
    }
    if (si.networkBytesSent != null || si.networkBytesRecv != null) {
      return [
        {
          interface: "total",
          bytesRecv: si.networkBytesRecv,
          bytesSent: si.networkBytesSent,
          bytesRecvRate: si.networkBytesRecvRate,
          bytesSentRate: si.networkBytesSentRate,
        },
      ];
    }
    return [];
  }

  private extractIpAddresses(si: any): string[] {
    if (!si?.networkInterfaces?.length) return [];
    const ips: string[] = [];
    for (const iface of si.networkInterfaces) {
      if (iface.isLoopback) continue;
      if (!iface.isUp) continue;
      if (iface.ipAddresses?.length) {
        for (const addr of iface.ipAddresses) {
          // Strip CIDR notation (e.g., "172.151.151.35/16" → "172.151.151.35")
          const ip = addr.split("/")[0];
          if (ip && !ip.startsWith("::") && ip !== "127.0.0.1") {
            ips.push(ip);
          }
        }
      }
    }
    return ips;
  }

  /**
   * Resolve region code from Organization → Region (seeded data).
   * Cached in-memory to avoid repeated DB lookups on every heartbeat.
   */
  private async resolveOrgRegion(
    organizationId: string,
  ): Promise<string | undefined> {
    if (!organizationId) return undefined;

    if (this.orgRegionCache.has(organizationId)) {
      return this.orgRegionCache.get(organizationId) ?? undefined;
    }

    try {
      // Raw SQL avoids TypeORM soft-delete filter on regions (which has no deleted_at column)
      const rows = await this.orgRepository.query(
        `SELECT r.code FROM organizations o JOIN regions r ON o.region_id = r.id WHERE o.organization_id = $1`,
        [organizationId],
      );
      const regionCode: string | null = rows?.[0]?.code ?? null;
      this.orgRegionCache.set(organizationId, regionCode);
      return regionCode ?? undefined;
    } catch (error) {
      this.logger.warn(
        `Failed to resolve region for org '${organizationId}': ${error.message}`,
      );
      return undefined;
    }
  }

  private detectOsType(os: string): string {
    const lower = os.toLowerCase();
    if (
      lower.includes("linux") ||
      lower.includes("ubuntu") ||
      lower.includes("debian") ||
      lower.includes("centos") ||
      lower.includes("rhel") ||
      lower.includes("alpine")
    ) {
      return "linux";
    }
    if (lower.includes("windows") || lower.includes("win32")) {
      return "windows";
    }
    if (lower.includes("darwin") || lower.includes("macos")) {
      return "linux"; // Treat macOS as linux for monitoring purposes
    }
    return "other";
  }
}
