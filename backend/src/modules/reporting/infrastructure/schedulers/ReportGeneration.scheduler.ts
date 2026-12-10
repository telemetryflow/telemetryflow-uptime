import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { ConfigService } from '@nestjs/config';
import {
  IReportDefinitionRepository,
  REPORT_DEFINITION_REPOSITORY,
} from '../../domain/repositories';
import { GenerateReportCommand } from '../../application/commands';

@Injectable()
export class ReportGenerationScheduler {
  private readonly logger = new Logger(ReportGenerationScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly configService: ConfigService,
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
  ) {}

  /**
   * Generate daily reports every day at 6:00 AM UTC
   */
  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async handleDailyReports(): Promise<void> {
    if (!this.isSchedulerEnabled()) {
      this.logger.debug('Report scheduler is disabled');
      return;
    }

    this.logger.log('Starting daily report generation...');

    const definitions =
      await this.reportDefinitionRepository.findEnabledBySchedule('daily');

    this.logger.log(
      `Found ${definitions.length} daily report definitions to generate`,
    );

    for (const definition of definitions) {
      try {
        await this.commandBus.execute(
          new GenerateReportCommand(
            definition.getId(),
            definition.getOrganizationId(),
            'scheduler',
          ),
        );

        this.logger.log(
          `Successfully dispatched daily report generation for definition ${definition.getId()} (${definition.getName()})`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to generate daily report for definition ${definition.getId()} (${definition.getName()}): ${error.message}`,
          error.stack,
        );
      }
    }

    this.logger.log('Daily report generation cycle completed');
  }

  /**
   * Generate weekly reports every Monday at 6:00 AM UTC
   */
  @Cron('0 6 * * 1')
  async handleWeeklyReports(): Promise<void> {
    if (!this.isSchedulerEnabled()) {
      this.logger.debug('Report scheduler is disabled');
      return;
    }

    this.logger.log('Starting weekly report generation...');

    const definitions =
      await this.reportDefinitionRepository.findEnabledBySchedule('weekly');

    this.logger.log(
      `Found ${definitions.length} weekly report definitions to generate`,
    );

    for (const definition of definitions) {
      try {
        await this.commandBus.execute(
          new GenerateReportCommand(
            definition.getId(),
            definition.getOrganizationId(),
            'scheduler',
          ),
        );

        this.logger.log(
          `Successfully dispatched weekly report generation for definition ${definition.getId()} (${definition.getName()})`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to generate weekly report for definition ${definition.getId()} (${definition.getName()}): ${error.message}`,
          error.stack,
        );
      }
    }

    this.logger.log('Weekly report generation cycle completed');
  }

  /**
   * Generate monthly reports on the 1st of each month at 6:00 AM UTC
   */
  @Cron('0 6 1 * *')
  async handleMonthlyReports(): Promise<void> {
    if (!this.isSchedulerEnabled()) {
      this.logger.debug('Report scheduler is disabled');
      return;
    }

    this.logger.log('Starting monthly report generation...');

    const definitions =
      await this.reportDefinitionRepository.findEnabledBySchedule('monthly');

    this.logger.log(
      `Found ${definitions.length} monthly report definitions to generate`,
    );

    for (const definition of definitions) {
      try {
        await this.commandBus.execute(
          new GenerateReportCommand(
            definition.getId(),
            definition.getOrganizationId(),
            'scheduler',
          ),
        );

        this.logger.log(
          `Successfully dispatched monthly report generation for definition ${definition.getId()} (${definition.getName()})`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to generate monthly report for definition ${definition.getId()} (${definition.getName()}): ${error.message}`,
          error.stack,
        );
      }
    }

    this.logger.log('Monthly report generation cycle completed');
  }

  private isSchedulerEnabled(): boolean {
    return this.configService.get<boolean>('REPORT_SCHEDULER_ENABLED', true);
  }
}
