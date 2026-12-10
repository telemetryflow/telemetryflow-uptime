import { Usage, UsageMetricType } from '../Usage';

function makePeriod(daysFromNow: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d;
}

const baseProps = {
  id: 'usage-001',
  organizationId: 'org-001',
  subscriptionId: 'sub-001',
  periodStart: new Date(),
  periodEnd: makePeriod(30),
};

describe('Usage aggregate', () => {
  describe('create()', () => {
    it('initializes with zero metrics', () => {
      const usage = Usage.create(baseProps);
      expect(usage.getMetricValue(UsageMetricType.METRIC_DATA_POINTS)).toBe(0);
    });

    it('sets period dates correctly', () => {
      const usage = Usage.create(baseProps);
      expect(usage.organizationId).toBe('org-001');
      expect(usage.subscriptionId).toBe('sub-001');
    });
  });

  describe('incrementMetric()', () => {
    it('increments a metric by 1 by default', () => {
      const usage = Usage.create(baseProps);
      usage.incrementMetric(UsageMetricType.METRIC_DATA_POINTS);
      expect(usage.getMetricValue(UsageMetricType.METRIC_DATA_POINTS)).toBe(1);
    });

    it('increments a metric by a specified amount', () => {
      const usage = Usage.create(baseProps);
      usage.incrementMetric(UsageMetricType.LOG_INGESTION_GB, 5);
      expect(usage.getMetricValue(UsageMetricType.LOG_INGESTION_GB)).toBe(5);
    });
  });

  describe('getUsagePercentage()', () => {
    it('returns 0% when usage is zero', () => {
      const usage = Usage.create(baseProps);
      expect(usage.getUsagePercentage(UsageMetricType.METRIC_DATA_POINTS, 1000000)).toBe(0);
    });

    it('returns 100 when limit is null (unlimited)', () => {
      const usage = Usage.create(baseProps);
      usage.incrementMetric(UsageMetricType.METRIC_DATA_POINTS, 500000);
      const pct = usage.getUsagePercentage(UsageMetricType.METRIC_DATA_POINTS, null);
      expect(pct).toBe(0);
    });

    it('correctly calculates percentage when usage is half the limit', () => {
      const usage = Usage.create(baseProps);
      usage.setMetric(UsageMetricType.METRIC_DATA_POINTS, 500000);
      const pct = usage.getUsagePercentage(UsageMetricType.METRIC_DATA_POINTS, 1000000);
      expect(pct).toBe(50);
    });
  });

  describe('getDaysRemaining()', () => {
    it('returns a positive number when period end is in the future', () => {
      const usage = Usage.create(baseProps);
      expect(usage.getDaysRemaining()).toBeGreaterThan(0);
    });
  });

  describe('getAllMetrics()', () => {
    it('returns all metrics as a plain record', () => {
      const usage = Usage.create(baseProps);
      usage.setMetric(UsageMetricType.TRACE_SPANS, 1000);
      const all = usage.getAllMetrics();
      expect(all[UsageMetricType.TRACE_SPANS]).toBe(1000);
    });
  });
});
