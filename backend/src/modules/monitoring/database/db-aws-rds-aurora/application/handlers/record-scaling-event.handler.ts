import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { RecordScalingEventCommand } from "../commands/record-scaling-event.command";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@CommandHandler(RecordScalingEventCommand)
export class RecordScalingEventHandler implements ICommandHandler<RecordScalingEventCommand> {
  private readonly logger = new Logger(RecordScalingEventHandler.name);

  constructor(
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(command: RecordScalingEventCommand): Promise<{ recorded: boolean }> {
    try {
      const delta = Math.abs(command.newAcu - command.previousAcu);
      const direction = command.newAcu > command.previousAcu ? "scale_up" : "scale_down";

      await this.chService.insertEvents([
        {
          timestamp: command.timestamp,
          organization_id: command.organizationId,
          cluster_identifier: command.clusterIdentifier,
          event_type: "scaling",
          event_data: JSON.stringify({
            instanceIdentifier: command.instanceIdentifier,
            previousAcu: command.previousAcu,
            newAcu: command.newAcu,
            delta: Number(delta.toFixed(2)),
            direction,
          }),
          severity: "info",
        },
      ]);

      this.logger.log(
        `Recorded ${direction} event for instance '${command.instanceIdentifier}' ` +
        `in cluster '${command.clusterIdentifier}': ` +
        `${command.previousAcu} ACU -> ${command.newAcu} ACU`,
      );

      return { recorded: true };
    } catch (error) {
      this.logger.error(
        `Failed to record scaling event for instance '${command.instanceIdentifier}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
