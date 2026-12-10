import { Injectable, Logger } from '@nestjs/common';
import { GetSubscriptionQuery } from '../queries/GetSubscription.query';
import { Subscription } from '../../domain/aggregates/Subscription';
import { SubscriptionService } from '../../infrastructure/services/SubscriptionService';

@Injectable()
export class GetSubscriptionHandler {
  private readonly logger = new Logger(GetSubscriptionHandler.name);

  constructor(private readonly subscriptionService: SubscriptionService) {}

  async execute(query: GetSubscriptionQuery): Promise<Subscription | null> {
    this.logger.debug(`Fetching subscription for org ${query.organizationId}`);
    return this.subscriptionService.getSubscription(query.organizationId);
  }
}
