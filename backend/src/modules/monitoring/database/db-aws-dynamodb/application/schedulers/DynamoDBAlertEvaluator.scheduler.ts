import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { EvaluateDynamoDBAlertsCommand } from '../commands/EvaluateDynamoDBAlerts.command';

@Injectable()
export class DynamoDBAlertEvaluatorScheduler {
  private readonly logger = new Logger(DynamoDBAlertEvaluatorScheduler.name);

  constructor(private readonly commandBus: CommandBus) {}

  @Cron('*/60 * * * * *')
  async evaluateAlerts(): Promise<void> {
    this.logger.debug('DynamoDB alert evaluation tick (placeholder - requires org discovery)');
  }

  async evaluateForOrganization(organizationId: string) {
    return this.commandBus.execute(new EvaluateDynamoDBAlertsCommand(organizationId));
  }
}
