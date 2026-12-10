import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { IngestAuroraMetricsCommand } from "../commands/ingest-aurora-metrics.command";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";

@CommandHandler(IngestAuroraMetricsCommand)
export class IngestAuroraMetricsHandler implements ICommandHandler<IngestAuroraMetricsCommand> {
  private readonly logger = new Logger(IngestAuroraMetricsHandler.name);

  /** ACU delta threshold above which a scaling event is recorded */
  private static readonly SCALING_DELTA_THRESHOLD = 0.5;

  constructor(
    private readonly chService: AuroraClickHouseService,
    private readonly clusterRepo: TypeormAuroraClusterRepository,
  ) {}

  async execute(command: IngestAuroraMetricsCommand): Promise<{ inserted: number; scalingEventsDetected: number }> {
    try {
      if (command.metrics.length === 0) {
        return { inserted: 0, scalingEventsDetected: 0 };
      }

      // Cluster identifiers are client input: each must be registered to this org.
      for (const identifier of new Set(command.metrics.map((m) => m.clusterIdentifier))) {
        const cluster =
          identifier &&
          (await this.clusterRepo.findByOrgAndIdentifier(command.organizationId, identifier));
        if (!cluster) {
          throw new NotFoundException(`Aurora cluster ${identifier} is not registered`);
        }
      }

      const now = new Date().toISOString();

      const records = command.metrics.map((m) => ({
        timestamp: now,
        organization_id: command.organizationId,
        workspace_id: command.workspaceId,
        cluster_identifier: m.clusterIdentifier,
        instance_identifier: m.instanceIdentifier,
        metric_name: m.metricName,
        metric_category: m.metricCategory,
        value: m.value,
        unit: m.unit,
        dimensions: m.dimensions,
      }));

      await this.chService.insertMetrics(records);

      // Detect scaling events: ServerlessDatabaseCapacity delta > threshold
      const scalingEvents = this.detectScalingEvents(command.metrics, now, command.organizationId);

      if (scalingEvents.length > 0) {
        await this.chService.insertEvents(scalingEvents);
        this.logger.log(
          `Detected ${scalingEvents.length} scaling event(s) for org=${command.organizationId}`,
        );
      }

      this.logger.log(
        `Ingested ${records.length} Aurora metrics for org=${command.organizationId}`,
      );

      return { inserted: records.length, scalingEventsDetected: scalingEvents.length };
    } catch (error) {
      this.logger.error(
        `Failed to ingest Aurora metrics: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Groups ServerlessDatabaseCapacity metrics by instance and detects
   * significant ACU changes between consecutive data points.
   * Returns CH event records for each detected scaling event.
   */
  private detectScalingEvents(
    metrics: IngestAuroraMetricsCommand["metrics"],
    timestamp: string,
    organizationId: string,
  ): Array<{
    timestamp: string;
    organization_id: string;
    cluster_identifier: string;
    event_type: string;
    event_data: string;
    severity: string;
  }> {
    const capacityMetrics = metrics.filter(
      (m) => m.metricName === "ServerlessDatabaseCapacity",
    );

    if (capacityMetrics.length === 0) return [];

    // Group by instance to find per-instance capacity values
    const byInstance = new Map<string, number[]>();
    for (const m of capacityMetrics) {
      const key = `${m.clusterIdentifier}::${m.instanceIdentifier}`;
      if (!byInstance.has(key)) {
        byInstance.set(key, []);
      }
      byInstance.get(key)!.push(m.value);
    }

    const events: Array<{
      timestamp: string;
      organization_id: string;
      cluster_identifier: string;
      event_type: string;
      event_data: string;
      severity: string;
    }> = [];

    for (const [key, values] of byInstance) {
      if (values.length < 2) continue;

      const [clusterId, instanceId] = key.split("::");
      const minVal = Math.min(...values);
      const maxVal = Math.max(...values);
      const delta = Math.abs(maxVal - minVal);

      if (delta > IngestAuroraMetricsHandler.SCALING_DELTA_THRESHOLD) {
        events.push({
          timestamp,
          organization_id: organizationId,
          cluster_identifier: clusterId,
          event_type: "scaling",
          event_data: JSON.stringify({
            instanceIdentifier: instanceId,
            previousAcu: minVal,
            newAcu: maxVal,
            delta: Number(delta.toFixed(2)),
          }),
          severity: "info",
        });
      }
    }

    return events;
  }
}
