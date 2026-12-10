import { Injectable, Logger, ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { CreateSubscriptionCommand } from '../commands/CreateSubscription.command';
import { Subscription } from '../../domain/aggregates/Subscription';
import { SubscriptionService } from '../../infrastructure/services/SubscriptionService';

@Injectable()
export class CreateSubscriptionHandler {
  private readonly logger = new Logger(CreateSubscriptionHandler.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  async execute(command: CreateSubscriptionCommand): Promise<Subscription> {
    this.logger.log(`Creating subscription for org ${command.organizationId} on plan ${command.planType}`);

    const existing = await this.subscriptionService.getSubscription(command.organizationId);
    if (existing) {
      throw new ConflictException(`Organization ${command.organizationId} already has an active subscription`);
    }

    const plan = await this.subscriptionService.getPlanByType(command.planType);
    if (!plan) {
      throw new NotFoundException(`Plan ${command.planType} not found`);
    }

    return this.subscriptionService.createSubscription({
      organizationId: command.organizationId,
      planType: command.planType,
      billingCycle: command.billingCycle,
      withTrial: command.withTrial,
    });
  }
}
