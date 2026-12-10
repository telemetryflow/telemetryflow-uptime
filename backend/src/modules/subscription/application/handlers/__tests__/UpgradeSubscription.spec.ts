import { NotFoundException } from '@nestjs/common';
import { UpgradeSubscriptionHandler } from '../UpgradeSubscription.handler';
import { UpgradeSubscriptionCommand } from '../../commands/UpgradeSubscription.command';
import { PlanType, BillingCycle } from '../../../domain/aggregates/Plan';
import { Subscription, SubscriptionStatus } from '../../../domain/aggregates/Subscription';

function makeMockSubscription(overrides: Partial<{ id: string; planType: PlanType }> = {}): Partial<Subscription> {
  return {
    id: overrides.id ?? 'sub-001',
    organizationId: 'org-001',
    planType: overrides.planType ?? PlanType.STARTER,
    isActive: () => true,
    canUpgrade: () => true,
    status: SubscriptionStatus.ACTIVE,
  } as unknown as Subscription;
}

function makeUpgradedSubscription(): Partial<Subscription> {
  return {
    id: 'sub-001',
    organizationId: 'org-001',
    planType: PlanType.PROFESSIONAL,
    isActive: () => true,
    status: SubscriptionStatus.ACTIVE,
  } as unknown as Subscription;
}

describe('UpgradeSubscriptionHandler', () => {
  let handler: UpgradeSubscriptionHandler;
  let mockService: {
    getSubscription: jest.Mock;
    changePlan: jest.Mock;
  };

  beforeEach(() => {
    mockService = {
      getSubscription: jest.fn().mockResolvedValue(makeMockSubscription()),
      changePlan: jest.fn().mockResolvedValue(makeUpgradedSubscription()),
    };

    handler = new UpgradeSubscriptionHandler(mockService as any);
  });

  it('should return the upgraded subscription on success', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-001',
      PlanType.PROFESSIONAL,
      BillingCycle.MONTHLY,
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBeDefined();
    expect(mockService.changePlan).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when no subscription exists for the org', async () => {
    // Arrange
    mockService.getSubscription.mockResolvedValue(null);
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-999',
      PlanType.PROFESSIONAL,
      BillingCycle.MONTHLY,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockService.changePlan).not.toHaveBeenCalled();
  });

  it('should pass subscriptionId and newPlanType to changePlan', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-001',
      PlanType.ENTERPRISE,
      BillingCycle.YEARLY,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockService.changePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriptionId: 'sub-001',
        newPlanType: PlanType.ENTERPRISE,
      }),
    );
  });

  it('should pass billingCycle to changePlan', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-001',
      PlanType.PROFESSIONAL,
      BillingCycle.YEARLY,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockService.changePlan).toHaveBeenCalledWith(
      expect.objectContaining({ billingCycle: BillingCycle.YEARLY }),
    );
  });

  it('should pass immediate=true when requested', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-001',
      PlanType.PROFESSIONAL,
      BillingCycle.MONTHLY,
      true,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockService.changePlan).toHaveBeenCalledWith(
      expect.objectContaining({ immediate: true }),
    );
  });

  it('should look up subscription by the organizationId from the command', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-42',
      PlanType.PROFESSIONAL,
      BillingCycle.MONTHLY,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockService.getSubscription).toHaveBeenCalledWith('org-42');
  });

  it('should default immediate to false when not specified', async () => {
    // Arrange
    const command = new UpgradeSubscriptionCommand(
      'sub-001',
      'org-001',
      PlanType.PROFESSIONAL,
      BillingCycle.MONTHLY,
      // immediate defaults to false
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockService.changePlan).toHaveBeenCalledWith(
      expect.objectContaining({ immediate: false }),
    );
  });
});
