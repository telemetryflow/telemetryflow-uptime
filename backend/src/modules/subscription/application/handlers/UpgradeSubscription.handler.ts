import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { UpgradeSubscriptionCommand } from '../commands/UpgradeSubscription.command';
import { Subscription } from '../../domain/aggregates/Subscription';
import { SubscriptionService } from '../../infrastructure/services/SubscriptionService';

@Injectable()
export class UpgradeSubscriptionHandler {
  private readonly logger = new Logger(UpgradeSubscriptionHandler.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  async execute(command: UpgradeSubscriptionCommand): Promise<Subscription> {
    this.logger.log(`Upgrading subscription ${command.subscriptionId} to plan ${command.newPlanType}`);

    const current = await this.subscriptionService.getSubscription(command.organizationId);
    if (!current) {
      throw new NotFoundException(`No subscription found for organization ${command.organizationId}`);
    }

    return this.subscriptionService.changePlan({
      subscriptionId: command.subscriptionId,
      newPlanType: command.newPlanType,
      billingCycle: command.billingCycle,
      immediate: command.immediate,
    });
  }
}
