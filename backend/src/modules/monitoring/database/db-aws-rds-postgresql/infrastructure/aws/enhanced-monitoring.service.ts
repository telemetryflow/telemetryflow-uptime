import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory, AwsCredentialConfig } from "./aws-client.factory";
import { RateLimiterService } from "./rate-limiter.service";
import {
  GetQueryResultsCommand,
  FilterLogEventsCommand,
} from "@aws-sdk/client-cloudwatch-logs";

// ============================================================================
// Enhanced Monitoring Types
// ============================================================================

export interface EnhancedMonitoringMetric {
  timestamp: string;
  instanceIdentifier: string;
  metricName: string;
  value: number;
  unit: string;
  source: "enhanced_monitoring";
  labels: Record<string, string>;
}

export interface EnhancedMonitoringPayload {
  instanceIdentifier: string;
  timestamp: string;
  cpuUtilization: {
    guest: number;
    irq: number;
    system: number;
    wait: number;
    idle: number;
    user: number;
    total: number;
    steal: number;
    nice: number;
  };
  memory: {
    free: number;
    used: number;
    buffers: number;
    cached: number;
    total: number;
    hugePagesTotal: number;
    hugePagesFree: number;
    hugePagesRsvd: number;
    hugePagesSurp: number;
  };
  fileSys: Array<{
    mountPoint: string;
    name: string;
    total: number;
    used: number;
    usedPct: number;
    usedInodes: number;
    totalInodes: number;
    usedInodesPct: number;
  }>;
  network: Array<{
    interface: string;
    rx: number;
    tx: number;
  }>;
  diskIO: Array<{
    device: string;
    readIOsPS: number;
    writeIOsPS: number;
    readKbPS: number;
    writeKbPS: number;
    await: number;
    rrqmPS: number;
    wrqmPS: number;
    avgQueueLen: number;
    tps: number;
  }>;
  processList: Array<{
    name: string;
    vss: number;
    rss: number;
    pid: number;
    cpuUsed: number;
    memoryUsedPct: number;
  }>;
  loadAverageMinute: {
    one: number;
    five: number;
    fifteen: number;
  };
  tasks: {
    running: number;
    sleeping: number;
    zombie: number;
    stopped: number;
    total: number;
  };
  swap: {
    free: number;
    used: number;
    total: number;
    usedPct: number;
  };
}

@Injectable()
export class EnhancedMonitoringService {
  private readonly logger = new Logger(EnhancedMonitoringService.name);

  /** CloudWatch Logs group for RDS Enhanced Monitoring */
  private readonly LOG_GROUP_PREFIX = "RDSOSMetrics";

  constructor(
    private readonly clientFactory: AwsClientFactory,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Fetch Enhanced Monitoring metrics for an RDS instance.
   * Reads from the CloudWatch Logs group RDSOSMetrics.
   */
  async fetchEnhancedMetrics(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<EnhancedMonitoringPayload[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getCloudWatchLogsClient(credentialConfig);
    const logGroupName = `${this.LOG_GROUP_PREFIX}`;
    const logStreamName = instanceIdentifier;

    const payloads: EnhancedMonitoringPayload[] = [];
    let nextToken: string | undefined;

    try {
      do {
        await this.rateLimiter.acquireToken(accountKey);

        const result = await client.send(
          new FilterLogEventsCommand({
            logGroupName,
            logStreamNames: [logStreamName],
            startTime: startTime.getTime(),
            endTime: endTime.getTime(),
            nextToken,
          }),
        );

        for (const event of result.events ?? []) {
          if (!event.message) continue;

          try {
            const rawPayload = JSON.parse(event.message);
            const payload = this.parseEnhancedMonitoringPayload(
              rawPayload,
              instanceIdentifier,
            );
            payloads.push(payload);
          } catch (parseError) {
            this.logger.warn(
              `Failed to parse Enhanced Monitoring payload: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
            );
          }
        }

        nextToken = result.nextToken;
      } while (nextToken);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to fetch Enhanced Monitoring for ${instanceIdentifier}: ${message}`,
      );
    }

    return payloads;
  }

  /**
   * Convert Enhanced Monitoring payloads to flat metric records.
   */
  flattenToMetrics(
    payloads: EnhancedMonitoringPayload[],
  ): EnhancedMonitoringMetric[] {
    const metrics: EnhancedMonitoringMetric[] = [];

    for (const payload of payloads) {
      const baseLabels = {
        instance_identifier: payload.instanceIdentifier,
        source: "enhanced_monitoring",
      };

      // CPU metrics
      metrics.push(
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_guest", value: payload.cpuUtilization.guest, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "guest" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_system", value: payload.cpuUtilization.system, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "system" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_user", value: payload.cpuUtilization.user, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "user" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_idle", value: payload.cpuUtilization.idle, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "idle" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_wait", value: payload.cpuUtilization.wait, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "wait" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_total", value: payload.cpuUtilization.total, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "total" } },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_cpu_steal", value: payload.cpuUtilization.steal, unit: "Percent", source: "enhanced_monitoring", labels: { ...baseLabels, cpu_state: "steal" } },
      );

      // Memory metrics
      metrics.push(
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_memory_free", value: payload.memory.free, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_memory_used", value: payload.memory.used, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_memory_buffers", value: payload.memory.buffers, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_memory_cached", value: payload.memory.cached, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_memory_total", value: payload.memory.total, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
      );

      // Swap metrics
      metrics.push(
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_swap_free", value: payload.swap.free, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_swap_used", value: payload.swap.used, unit: "Bytes", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_swap_used_pct", value: payload.swap.usedPct, unit: "Percent", source: "enhanced_monitoring", labels: baseLabels },
      );

      // Load averages
      metrics.push(
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_load_avg_1m", value: payload.loadAverageMinute.one, unit: "None", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_load_avg_5m", value: payload.loadAverageMinute.five, unit: "None", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_load_avg_15m", value: payload.loadAverageMinute.fifteen, unit: "None", source: "enhanced_monitoring", labels: baseLabels },
      );

      // File system metrics
      for (const fs of payload.fileSys) {
        const fsLabels = { ...baseLabels, mount_point: fs.mountPoint, fs_name: fs.name };
        metrics.push(
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_fs_used_pct", value: fs.usedPct, unit: "Percent", source: "enhanced_monitoring", labels: fsLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_fs_total", value: fs.total, unit: "Bytes", source: "enhanced_monitoring", labels: fsLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_fs_used", value: fs.used, unit: "Bytes", source: "enhanced_monitoring", labels: fsLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_fs_used_inodes_pct", value: fs.usedInodesPct, unit: "Percent", source: "enhanced_monitoring", labels: fsLabels },
        );
      }

      // Network metrics
      for (const net of payload.network) {
        const netLabels = { ...baseLabels, interface: net.interface };
        metrics.push(
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_network_rx", value: net.rx, unit: "Bytes/Second", source: "enhanced_monitoring", labels: netLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_network_tx", value: net.tx, unit: "Bytes/Second", source: "enhanced_monitoring", labels: netLabels },
        );
      }

      // Disk IO metrics
      for (const disk of payload.diskIO) {
        const diskLabels = { ...baseLabels, device: disk.device };
        metrics.push(
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_read_iops", value: disk.readIOsPS, unit: "Count/Second", source: "enhanced_monitoring", labels: diskLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_write_iops", value: disk.writeIOsPS, unit: "Count/Second", source: "enhanced_monitoring", labels: diskLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_read_throughput", value: disk.readKbPS, unit: "KB/Second", source: "enhanced_monitoring", labels: diskLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_write_throughput", value: disk.writeKbPS, unit: "KB/Second", source: "enhanced_monitoring", labels: diskLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_avg_queue_len", value: disk.avgQueueLen, unit: "None", source: "enhanced_monitoring", labels: diskLabels },
          { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_disk_await", value: disk.await, unit: "Milliseconds", source: "enhanced_monitoring", labels: diskLabels },
        );
      }

      // Task metrics
      metrics.push(
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_tasks_running", value: payload.tasks.running, unit: "Count", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_tasks_sleeping", value: payload.tasks.sleeping, unit: "Count", source: "enhanced_monitoring", labels: baseLabels },
        { timestamp: payload.timestamp, instanceIdentifier: payload.instanceIdentifier, metricName: "em_tasks_zombie", value: payload.tasks.zombie, unit: "Count", source: "enhanced_monitoring", labels: baseLabels },
      );
    }

    return metrics;
  }

  /**
   * Parse the raw JSON payload from CloudWatch Logs into a structured type.
   */
  private parseEnhancedMonitoringPayload(
    raw: Record<string, any>,
    instanceIdentifier: string,
  ): EnhancedMonitoringPayload {
    return {
      instanceIdentifier: instanceIdentifier,
      timestamp: raw.timestamp ?? raw.currentTimeStamp ?? new Date().toISOString(),
      cpuUtilization: {
        guest: raw.cpuUtilization?.guest ?? 0,
        irq: raw.cpuUtilization?.irq ?? 0,
        system: raw.cpuUtilization?.system ?? 0,
        wait: raw.cpuUtilization?.wait ?? 0,
        idle: raw.cpuUtilization?.idle ?? 0,
        user: raw.cpuUtilization?.user ?? 0,
        total: raw.cpuUtilization?.total ?? 0,
        steal: raw.cpuUtilization?.steal ?? 0,
        nice: raw.cpuUtilization?.nice ?? 0,
      },
      memory: {
        free: raw.memory?.free ?? 0,
        used: raw.memory?.used ?? 0,
        buffers: raw.memory?.buffers ?? 0,
        cached: raw.memory?.cached ?? 0,
        total: raw.memory?.total ?? 0,
        hugePagesTotal: raw.memory?.hugePagesTotal ?? 0,
        hugePagesFree: raw.memory?.hugePagesFree ?? 0,
        hugePagesRsvd: raw.memory?.hugePagesRsvd ?? 0,
        hugePagesSurp: raw.memory?.hugePagesSurp ?? 0,
      },
      fileSys: (raw.fileSys ?? []).map((fs: Record<string, any>) => ({
        mountPoint: fs.mountPoint ?? "",
        name: fs.name ?? "",
        total: fs.total ?? 0,
        used: fs.used ?? 0,
        usedPct: fs.usedPct ?? 0,
        usedInodes: fs.usedInodes ?? 0,
        totalInodes: fs.totalInodes ?? 0,
        usedInodesPct: fs.usedInodesPct ?? 0,
      })),
      network: (raw.network ?? []).map((net: Record<string, any>) => ({
        interface: net.interface ?? "",
        rx: net.rx ?? 0,
        tx: net.tx ?? 0,
      })),
      diskIO: (raw.diskIO ?? []).map((disk: Record<string, any>) => ({
        device: disk.device ?? "",
        readIOsPS: disk.readIOsPS ?? 0,
        writeIOsPS: disk.writeIOsPS ?? 0,
        readKbPS: disk.readKbPS ?? 0,
        writeKbPS: disk.writeKbPS ?? 0,
        await: disk.await ?? 0,
        rrqmPS: disk.rrqmPS ?? 0,
        wrqmPS: disk.wrqmPS ?? 0,
        avgQueueLen: disk.avgQueueLen ?? 0,
        tps: disk.tps ?? 0,
      })),
      processList: (raw.processList ?? []).map((proc: Record<string, any>) => ({
        name: proc.name ?? "",
        vss: proc.vss ?? 0,
        rss: proc.rss ?? 0,
        pid: proc.pid ?? 0,
        cpuUsed: proc.cpuUsed ?? 0,
        memoryUsedPct: proc.memoryUsedPct ?? 0,
      })),
      loadAverageMinute: {
        one: raw.loadAverageMinute?.one ?? 0,
        five: raw.loadAverageMinute?.five ?? 0,
        fifteen: raw.loadAverageMinute?.fifteen ?? 0,
      },
      tasks: {
        running: raw.tasks?.running ?? 0,
        sleeping: raw.tasks?.sleeping ?? 0,
        zombie: raw.tasks?.zombie ?? 0,
        stopped: raw.tasks?.stopped ?? 0,
        total: raw.tasks?.total ?? 0,
      },
      swap: {
        free: raw.swap?.free ?? 0,
        used: raw.swap?.used ?? 0,
        total: raw.swap?.total ?? 0,
        usedPct: raw.swap?.usedPct ?? 0,
      },
    };
  }
}
