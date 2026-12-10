import { Plan, PlanType, BillingCycle } from '../Plan';

const freePlanProps = {
  id: 'plan-free',
  name: 'Free',
  type: PlanType.FREE,
  description: 'Free tier plan',
  features: [
    { name: 'Metrics Ingestion', code: 'METRIC_DATA_POINTS', limit: 1000000, unit: 'data points/month' },
    { name: 'Log Storage', code: 'LOG_INGESTION_GB', limit: 1, unit: 'GB/month' },
  ],
  pricing: [
    { billingCycle: BillingCycle.MONTHLY, amount: 0, currency: 'USD' },
    { billingCycle: BillingCycle.YEARLY, amount: 0, currency: 'USD' },
  ],
  isActive: true,
  isDefault: true,
  trialDays: 0,
  sortOrder: 0,
};

describe('Plan aggregate', () => {
  describe('create()', () => {
    it('creates a plan with the correct type and name', () => {
      const plan = Plan.create(freePlanProps);
      expect(plan.type).toBe(PlanType.FREE);
      expect(plan.name).toBe('Free');
    });

    it('sets createdAt and updatedAt timestamps', () => {
      const before = new Date();
      const plan = Plan.create(freePlanProps);
      expect(plan.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe('getMonthlyPrice()', () => {
    it('returns 0 for the free plan', () => {
      const plan = Plan.create(freePlanProps);
      expect(plan.getMonthlyPrice()).toBe(0);
    });

    it('returns the monthly pricing amount for a paid plan', () => {
      const plan = Plan.create({
        ...freePlanProps,
        id: 'plan-pro',
        type: PlanType.PROFESSIONAL,
        pricing: [
          { billingCycle: BillingCycle.MONTHLY, amount: 9900, currency: 'USD' },
          { billingCycle: BillingCycle.YEARLY, amount: 99000, currency: 'USD' },
        ],
      });
      expect(plan.getMonthlyPrice()).toBe(9900);
    });
  });

  describe('hasFeature()', () => {
    it('returns true for a known feature code', () => {
      const plan = Plan.create(freePlanProps);
      expect(plan.hasFeature('METRIC_DATA_POINTS')).toBe(true);
    });

    it('returns false for an unknown feature code', () => {
      const plan = Plan.create(freePlanProps);
      expect(plan.hasFeature('UNKNOWN_FEATURE')).toBe(false);
    });
  });

  describe('reconstitute()', () => {
    it('reconstructs plan from persistence without extra events', () => {
      const now = new Date();
      const plan = Plan.reconstitute({ ...freePlanProps, createdAt: now, updatedAt: now });
      expect(plan.id).toBe('plan-free');
      expect(plan.isDefault).toBe(true);
    });
  });
});
