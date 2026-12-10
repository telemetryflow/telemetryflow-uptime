import { DetectionRule } from '../anomaly-detection/domain/aggregates/DetectionRule';
import type { BaselineConfig } from '../anomaly-detection/domain/value-objects/BaselineConfig';

function makeRule(overrides: Partial<ConstructorParameters<typeof DetectionRule>[0]> = {}): DetectionRule {
  const config: BaselineConfig = {
    lookbackWeeks: 4,
    temporalSegmentation: true,
    warningSigma: 3.0,
    criticalSigma: 5.0,
    minDataPoints: 30,
    stddevFloor: 0.001,
  };
  return new DetectionRule({
    id: 'rule-1',
    organizationId: 'org-1',
    name: 'CPU Spike Detector',
    metricName: 'system.cpu.utilization',
    signalType: 'metric',
    detectionMethod: 'z-score',
    baselineConfig: config,
    createAlertOnAnomaly: true,
    notificationChannelIds: [],
    state: 'initializing',
    baselineStatus: 'pending',
    ...overrides,
  });
}

describe('DetectionRule aggregate', () => {
  describe('state transitions', () => {
    it('should start in initializing state', () => {
      const rule = makeRule();
      expect(rule.state).toBe('initializing');
    });

    it('should transition to active when enable() is called', () => {
      const rule = makeRule({ state: 'baseline-stale' });
      rule.enable();
      expect(rule.state).toBe('active');
    });

    it('should transition to baseline-stale when disable() is called', () => {
      const rule = makeRule({ state: 'active' });
      rule.disable();
      expect(rule.state).toBe('baseline-stale');
    });

    it('should transition to active when baseline becomes ready from initializing', () => {
      const rule = makeRule({ state: 'initializing', baselineStatus: 'computing' });
      rule.updateBaseline('ready');
      expect(rule.state).toBe('active');
      expect(rule.baselineStatus).toBe('ready');
    });

    it('should not change non-initializing state when baseline becomes ready', () => {
      const rule = makeRule({ state: 'active', baselineStatus: 'stale' });
      rule.updateBaseline('ready');
      expect(rule.state).toBe('active');
    });

    it('should transition to error state and record message on markError()', () => {
      const rule = makeRule({ state: 'active' });
      rule.markError('ClickHouse timeout');
      expect(rule.state).toBe('error');
      expect(rule.lastErrorMessage).toBe('ClickHouse timeout');
    });
  });

  describe('markEvaluated', () => {
    it('should clear error message and set lastEvaluatedAt', () => {
      const rule = makeRule({ state: 'error' });
      rule.markError('previous error');
      const before = Date.now();
      rule.markEvaluated();
      expect(rule.lastErrorMessage).toBeUndefined();
      expect(rule.lastEvaluatedAt).toBeDefined();
      expect(rule.lastEvaluatedAt!.getTime()).toBeGreaterThanOrEqual(before);
    });
  });

  describe('update()', () => {
    it('should update name and metricName independently', () => {
      const rule = makeRule();
      rule.update({ name: 'New Name' });
      expect(rule.name).toBe('New Name');
      expect(rule.metricName).toBe('system.cpu.utilization');
    });

    it('should update notificationChannelIds', () => {
      const rule = makeRule();
      rule.update({ notificationChannelIds: ['ch-1', 'ch-2'] });
      expect(rule.notificationChannelIds).toEqual(['ch-1', 'ch-2']);
    });
  });

  describe('getters', () => {
    it('should return empty array for notificationChannelIds when not set', () => {
      const rule = makeRule({ notificationChannelIds: undefined as any });
      expect(rule.notificationChannelIds).toEqual([]);
    });

    it('should expose all configured properties', () => {
      const rule = makeRule({
        workspaceId: 'ws-1',
        createAlertOnAnomaly: false,
      });
      expect(rule.workspaceId).toBe('ws-1');
      expect(rule.createAlertOnAnomaly).toBe(false);
      expect(rule.organizationId).toBe('org-1');
      expect(rule.detectionMethod).toBe('z-score');
      expect(rule.signalType).toBe('metric');
    });
  });

  describe('domain events', () => {
    it('should apply BaselineComputedEvent when baseline becomes ready', () => {
      const rule = makeRule({ state: 'active', baselineStatus: 'stale' });
      rule.updateBaseline('ready');
      const events = rule.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0].constructor.name).toBe('BaselineComputedEvent');
    });

    it('should not apply BaselineComputedEvent for non-ready statuses', () => {
      const rule = makeRule();
      rule.updateBaseline('computing');
      const events = rule.getUncommittedEvents();
      expect(events).toHaveLength(0);
    });
  });
});
