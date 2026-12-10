import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { NotFoundException } from "@nestjs/common";
import { SyncTsdbMetricsCommand } from "../commands/SyncTsdbMetrics.command";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@CommandHandler(SyncTsdbMetricsCommand)
export class SyncTsdbMetricsHandler implements ICommandHandler<SyncTsdbMetricsCommand> {
  constructor(
    private readonly metricsRepo: TsdbMetricsRepository,
    private readonly instanceRepo: TsdbInstanceRepository,
  ) {}

  async execute(command: SyncTsdbMetricsCommand): Promise<void> {
    const { instanceId, organizationId } = command;
    if (!(await this.instanceRepo.findById(instanceId, organizationId))) {
      throw new NotFoundException(`TimescaleDB instance ${instanceId} not found`);
    }

    const records = command.metrics.map((m) => ({
      timestamp: m.timestamp,
      organization_id: command.organizationId,
      workspace_id: "",
      instance_id: command.instanceId,
      host: "",
      metric_name: m.metricName,
      metric_value: m.metricValue,
      metric_type: m.metricType,
    }));

    await this.metricsRepo.insertMetrics(records);
    await this.instanceRepo.updateLastSeen(command.instanceId);
  }
}
