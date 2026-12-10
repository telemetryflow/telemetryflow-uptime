import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { SyncSqliteMetricsCommand } from "../commands/SyncSqliteMetrics.command";
import { Sqlite3ClickHouseService } from "../../infrastructure/services/Sqlite3ClickHouse.service";

@CommandHandler(SyncSqliteMetricsCommand)
export class SyncSqliteMetricsHandler implements ICommandHandler<SyncSqliteMetricsCommand> {
  constructor(
    private readonly chService: Sqlite3ClickHouseService,
  ) {}

  async execute(command: SyncSqliteMetricsCommand): Promise<void> {
    const records = command.metrics.map((m) => ({
      timestamp: new Date().toISOString(),
      organization_id: command.organizationId,
      workspace_id: "",
      instance_id: command.instanceId,
      metric_name: m.metricName,
      metric_value: m.metricValue,
      labels: m.labels ?? {},
    }));

    await this.chService.insertMetrics(records);
  }
}
