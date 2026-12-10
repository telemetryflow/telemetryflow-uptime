import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CreateSubscriptionHandler } from '../CreateSubscription.handler';
import { CreateSubscriptionCommand } from '../../commands/CreateSubscription.command';
import { PlanType, BillingCycle } from '../../../domain/aggregates/Plan';
import { Subscription, SubscriptionStatus } from '../../../domain/aggregates/Subscription';

function makeMockSubscription(): Partial<Subscription> {
  return {
    id: 'sub-001',
    organizationId: 'org-001',
    planType: PlanType.PROFESSIONAL,
    isActive: () => true,
    isTrialing: () => false,
    getDaysRemainingInPeriod: () => 25,
  } as unknown as Subscription;
}

describe('CreateSubscriptionHandler', () => {
  let handler: CreateSubscriptionHandler;
  let mockService: {
    getSubscription: jest.Mock;
    getPlanByType: jest.Mock;
    createSubscription: jest.Mock;
  };

  beforeEach(async () => {
    mockService = {
      getSubscription: jest.fn().mockResolvedValue(null),
      getPlanByType: jest.fn().mockResolvedValue({ id: 'plan-pro', type: PlanType.PROFESSIONAL }),
      createSubscription: jest.fn().mockResolvedValue(makeMockSubscription()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateSubscriptionHandler,
        {
          provide: 'SubscriptionService',
          useValue: mockService,
        },
      ],
    })
      .overrideProvider('SubscriptionService')
      .useValue(mockService)
      .compile();

    // Manually inject because handler uses class dependency, not token
    handler = new CreateSubscriptionHandler(mockService as any);
  });

  it('creates a subscription for a new organization', async () => {
    const command = new CreateSubscriptionCommand('org-001', PlanType.PROFESSIONAL, BillingCycle.MONTHLY);
    const result = await handler.execute(command);
    expect(result).toBeDefined();
    expect(mockService.createSubscription).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when org already has a subscription', async () => {
    mockService.getSubscription.mockResolvedValue(makeMockSubscription());
    const command = new CreateSubscriptionCommand('org-001', PlanType.PROFESSIONAL, BillingCycle.MONTHLY);
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException when plan type does not exist', async () => {
    mockService.getPlanByType.mockResolvedValue(null);
    const command = new CreateSubscriptionCommand('org-002', PlanType.ENTERPRISE, BillingCycle.YEARLY);
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('passes withTrial=true to the service when requested', async () => {
    const command = new CreateSubscriptionCommand('org-003', PlanType.STARTER, BillingCycle.MONTHLY, true);
    await handler.execute(command);
    expect(mockService.createSubscription).toHaveBeenCalledWith(
      expect.objectContaining({ withTrial: true }),
    );
  });
});
