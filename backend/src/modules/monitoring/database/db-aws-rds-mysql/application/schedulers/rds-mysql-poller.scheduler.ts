import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { CommandBus } from "@nestjs/cqrs";
import { TypeormRdsMysqlInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-rds-mysql-instance.repository";
import {
  IngestCloudwatchMetricsCommand,
  IngestEnhancedMonitoringCommand,
  IngestPerformanceInsightsCommand,
  IngestRdsEventsCommand,
  IngestSlowQueryLogCommand,
  RefreshInstanceMetadataCommand,
} from "../commands";

@Injectable()
export class RdsMysqlPollerScheduler {
  private readonly logger = new Logger(RdsMysqlPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
  ) {}

  @Cron("0 * * * * *")
  async pollCloudWatchMetrics(): Promise<void> {
    const instances = await this.instanceRepo.findAllEnabled();
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 60 * 1000);

    for (const instance of instances) {
      try {
        await this.commandBus.execute(new IngestCloudwatchMetricsCommand(instance.id, instance.organizationId, startTime, endTime));
      } catch (error: any) {
        this.logger.warn(`CW poll failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
      }
    }
  }

  @Cron("0 * * * * *")
  async pollEnhancedMonitoring(): Promise<void> {
    const instances = await this.instanceRepo.findAllEnabled();

    for (const instance of instances) {
      if (!instance.enhancedMonitoringEnabled) continue;
      try {
        await this.commandBus.execute(new IngestEnhancedMonitoringCommand(instance.id, instance.organizationId));
      } catch (error: any) {
        this.logger.warn(`EM poll failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
      }
    }
  }

  @Cron("0 * * * * *")
  async pollPerformanceInsights(): Promise<void> {
    const instances = await this.instanceRepo.findAllEnabled();

    for (const instance of instances) {
      if (!instance.performanceInsightsEnabled) continue;
      try {
        await this.commandBus.execute(new IngestPerformanceInsightsCommand(instance.id, instance.organizationId));
      } catch (error: any) {
        this.logger.warn(`PI poll failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
      }
    }
  }

  @Cron("0 */5 * * * *")
  async pollRdsApi(): Promise<void> {
    const instances = await this.instanceRepo.findAllEnabled();
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 5 * 60 * 1000);

    for (const instance of instances) {
      try {
        await this.commandBus.execute(new RefreshInstanceMetadataCommand(instance.id, instance.organizationId));
        await this.commandBus.execute(new IngestRdsEventsCommand(instance.id, instance.organizationId, startTime, endTime));
      } catch (error: any) {
        this.logger.warn(`RDS API poll failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
      }
    }
  }

  @Cron("0 */5 * * * *")
  async pollSlowQueryLog(): Promise<void> {
    const instances = await this.instanceRepo.findAllEnabled();

    for (const instance of instances) {
      try {
        await this.commandBus.execute(new IngestSlowQueryLogCommand(instance.id, instance.organizationId));
      } catch (error: any) {
        this.logger.warn(`Slow query poll failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
      }
    }
  }
}
