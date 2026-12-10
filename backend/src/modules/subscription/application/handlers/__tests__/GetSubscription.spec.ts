import { GetSubscriptionHandler } from '../GetSubscription.handler';
import { GetSubscriptionQuery } from '../../queries/GetSubscription.query';
import { PlanType, BillingCycle } from '../../../domain/aggregates/Plan';
import { Subscription, SubscriptionStatus } from '../../../domain/aggregates/Subscription';

function makeMockSubscription(orgId: string = 'org-001'): Partial<Subscription> {
  return {
    id: 'sub-001',
    organizationId: orgId,
    planType: PlanType.PROFESSIONAL,
    status: SubscriptionStatus.ACTIVE,
    billingCycle: BillingCycle.MONTHLY,
    isActive: () => true,
    isTrialing: () => false,
    isPastDue: () => false,
    getDaysRemainingInPeriod: () => 20,
  } as unknown as Subscription;
}

describe('GetSubscriptionHandler', () => {
  let handler: GetSubscriptionHandler;
  let mockService: { getSubscription: jest.Mock };

  beforeEach(() => {
    mockService = {
      getSubscription: jest.fn(),
    };
    handler = new GetSubscriptionHandler(mockService as any);
  });

  it('should return the subscription when one exists for the org', async () => {
    // Arrange
    mockService.getSubscription.mockResolvedValue(makeMockSubscription('org-001'));
    const query = new GetSubscriptionQuery('org-001');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).not.toBeNull();
    expect(result!.organizationId).toBe('org-001');
    expect(result!.isActive()).toBe(true);
  });

  it('should return null when no subscription exists for the org', async () => {
    // Arrange
    mockService.getSubscription.mockResolvedValue(null);
    const query = new GetSubscriptionQuery('org-unknown');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toBeNull();
  });

  it('should delegate to subscriptionService.getSubscription with the correct organizationId', async () => {
    // Arrange
    mockService.getSubscription.mockResolvedValue(null);
    const query = new GetSubscriptionQuery('org-xyz');

    // Act
    await handler.execute(query);

    // Assert
    expect(mockService.getSubscription).toHaveBeenCalledTimes(1);
    expect(mockService.getSubscription).toHaveBeenCalledWith('org-xyz');
  });

  it('should not call getSubscription more than once per execute()', async () => {
    // Arrange
    mockService.getSubscription.mockResolvedValue(makeMockSubscription());
    const query = new GetSubscriptionQuery('org-001');

    // Act
    await handler.execute(query);

    // Assert
    expect(mockService.getSubscription).toHaveBeenCalledTimes(1);
  });

  it('should propagate service errors', async () => {
    // Arrange
    mockService.getSubscription.mockRejectedValue(new Error('Database timeout'));
    const query = new GetSubscriptionQuery('org-001');

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow('Database timeout');
  });

  it('should pass a trialing subscription through without modification', async () => {
    // Arrange
    const trialing = {
      ...makeMockSubscription(),
      status: SubscriptionStatus.TRIALING,
      isActive: () => true,
      isTrialing: () => true,
    } as unknown as Subscription;
    mockService.getSubscription.mockResolvedValue(trialing);

    // Act
    const result = await handler.execute(new GetSubscriptionQuery('org-001'));

    // Assert
    expect(result!.isTrialing()).toBe(true);
  });
});
