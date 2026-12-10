import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { RecordFailoverEventCommand } from "../commands/record-failover-event.command";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@CommandHandler(RecordFailoverEventCommand)
export class RecordFailoverEventHandler implements ICommandHandler<RecordFailoverEventCommand> {
  private readonly logger = new Logger(RecordFailoverEventHandler.name);

  constructor(
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(command: RecordFailoverEventCommand): Promise<{ recorded: boolean }> {
    try {
      await this.chService.insertEvents([
        {
          timestamp: command.timestamp,
          organization_id: command.organizationId,
          cluster_identifier: command.clusterIdentifier,
          event_type: "failover",
          event_data: JSON.stringify({
            previousWriter: command.previousWriter,
            newWriter: command.newWriter,
            failoverType: command.failoverType,
          }),
          severity: "warning",
        },
      ]);

      this.logger.warn(
        `Recorded failover event for cluster '${command.clusterIdentifier}': ` +
        `${command.previousWriter} -> ${command.newWriter} (type=${command.failoverType})`,
      );

      return { recorded: true };
    } catch (error) {
      this.logger.error(
        `Failed to record failover event for cluster '${command.clusterIdentifier}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
