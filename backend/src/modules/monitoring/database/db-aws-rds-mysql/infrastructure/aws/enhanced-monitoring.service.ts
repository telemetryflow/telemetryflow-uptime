import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory } from "./aws-client.factory";

@Injectable()
export class EnhancedMonitoringService {
  private readonly logger = new Logger(EnhancedMonitoringService.name);

  constructor(private readonly clientFactory: AwsClientFactory) {}

  async fetchMetrics(credential: any, dbInstanceIdentifier: string, startTime: Date, endTime: Date): Promise<any[]> {
    const client = await this.clientFactory.getCloudWatchLogsClient(credential);
    const { FilterLogEventsCommand } = await import("@aws-sdk/client-cloudwatch-logs");

    const logGroupName = `RDSOSMetrics`;

    try {
      const response = await client.send(new FilterLogEventsCommand({
        logGroupName,
        logStreamNamePrefix: dbInstanceIdentifier,
        startTime: startTime.getTime(),
        endTime: endTime.getTime(),
      }));

      const metrics: any[] = [];

      for (const event of response.events ?? []) {
        try {
          const payload = JSON.parse(event.message ?? "{}");
          const ts = new Date(event.timestamp ?? Date.now());

          // CPU per core
          for (const core of payload.cpuUtilization ?? []) {
            metrics.push({ metricName: "os.cpu.utilization", value: core.cpuUtilization, source: "enhanced_monitoring", dimensions: { core: String(core.core) }, timestamp: ts });
          }

          // Memory
          if (payload.memory) {
            metrics.push({ metricName: "os.memory.total", value: payload.memory.total, source: "enhanced_monitoring", timestamp: ts });
            metrics.push({ metricName: "os.memory.free", value: payload.memory.free, source: "enhanced_monitoring", timestamp: ts });
            metrics.push({ metricName: "os.memory.cached", value: payload.memory.cached, source: "enhanced_monitoring", timestamp: ts });
            metrics.push({ metricName: "os.memory.buffers", value: payload.memory.buffers, source: "enhanced_monitoring", timestamp: ts });
          }

          // Disk I/O
          for (const disk of payload.diskIO ?? []) {
            metrics.push({ metricName: "os.disk.readKb", value: disk.readKb, source: "enhanced_monitoring", dimensions: { device: disk.device }, timestamp: ts });
            metrics.push({ metricName: "os.disk.writeKb", value: disk.writeKb, source: "enhanced_monitoring", dimensions: { device: disk.device }, timestamp: ts });
          }

          // Filesystem
          for (const fs of payload.fileSys ?? []) {
            metrics.push({ metricName: "os.filesystem.used", value: fs.used, source: "enhanced_monitoring", dimensions: { mount: fs.mountPoint }, timestamp: ts });
            metrics.push({ metricName: "os.filesystem.total", value: fs.total, source: "enhanced_monitoring", dimensions: { mount: fs.mountPoint }, timestamp: ts });
          }

          // Network
          for (const iface of payload.network ?? []) {
            metrics.push({ metricName: "os.network.rx", value: iface.rx, source: "enhanced_monitoring", dimensions: { interface: iface.interface }, timestamp: ts });
            metrics.push({ metricName: "os.network.tx", value: iface.tx, source: "enhanced_monitoring", dimensions: { interface: iface.interface }, timestamp: ts });
          }

          // Process list (store as JSON blob reference)
          if (payload.processList) {
            metrics.push({ metricName: "os.process.count", value: payload.processList.length, source: "enhanced_monitoring", timestamp: ts });
          }
        } catch {}
      }

      return metrics;
    } catch (error: any) {
      this.logger.error(`Enhanced Monitoring fetch failed for ${dbInstanceIdentifier}: ${error.message}`);
      return [];
    }
  }
}
