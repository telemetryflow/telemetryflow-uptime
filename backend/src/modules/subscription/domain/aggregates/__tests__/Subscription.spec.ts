import { Subscription, SubscriptionStatus } from '../Subscription';
import { BillingCycle, PlanType } from '../Plan';

function makePeriod(daysFromNow: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d;
}

const baseProps = {
  id: 'sub-001',
  organizationId: 'org-001',
  planId: 'plan-pro',
  planType: PlanType.PROFESSIONAL,
  billingCycle: BillingCycle.MONTHLY,
  currentPeriodStart: new Date(),
  currentPeriodEnd: makePeriod(30),
  cancelAtPeriodEnd: false,
  quantity: 1,
};

describe('Subscription aggregate', () => {
  describe('create()', () => {
    it('creates active subscription when no trial end is set', () => {
      const sub = Subscription.create(baseProps);
      expect(sub.id).toBe('sub-001');
      expect(sub.isActive()).toBe(true);
    });

    it('creates trialing subscription when trialEnd is in the future', () => {
      const sub = Subscription.create({
        ...baseProps,
        trialStart: new Date(),
        trialEnd: makePeriod(14),
      });
      expect(sub.isTrialing()).toBe(true);
    });
  });

  describe('reconstitute()', () => {
    it('reconstructs from persisted props without side effects', () => {
      const now = new Date();
      const sub = Subscription.reconstitute({
        ...baseProps,
        status: SubscriptionStatus.ACTIVE,
        createdAt: now,
        updatedAt: now,
      });
      expect(sub.organizationId).toBe('org-001');
      expect(sub.planType).toBe(PlanType.PROFESSIONAL);
    });
  });

  describe('isActive()', () => {
    it('returns true when status is ACTIVE', () => {
      const sub = Subscription.create(baseProps);
      expect(sub.isActive()).toBe(true);
    });

    it('returns false when status is CANCELED', () => {
      const sub = Subscription.reconstitute({
        ...baseProps,
        status: SubscriptionStatus.CANCELED,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      expect(sub.isActive()).toBe(false);
    });
  });

  describe('getDaysRemainingInPeriod()', () => {
    it('returns a positive number when period end is in the future', () => {
      const sub = Subscription.create({ ...baseProps, currentPeriodEnd: makePeriod(10) });
      expect(sub.getDaysRemainingInPeriod()).toBeGreaterThan(0);
    });

    it('returns 0 or negative when period has expired', () => {
      const sub = Subscription.create({ ...baseProps, currentPeriodEnd: makePeriod(-5) });
      expect(sub.getDaysRemainingInPeriod()).toBeLessThanOrEqual(0);
    });
  });
});
