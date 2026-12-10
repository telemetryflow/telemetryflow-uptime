import { PredictionModel } from '../predictive-maintenance/domain/aggregates/PredictionModel';
import type { PredictionModelProps } from '../predictive-maintenance/domain/aggregates/PredictionModel';

function makeProps(overrides: Partial<PredictionModelProps> = {}): PredictionModelProps {
  return {
    id: 'model-1',
    organizationId: 'org-1',
    name: 'CPU Failure Predictor',
    resourceType: 'cpu' as any,
    algorithm: 'linear-regression' as any,
    horizons: ['1h', '6h', '24h'] as any,
    lookbackMultiplier: 2.0,
    alertThreshold: 0.9,
    holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
    notificationChannelIds: [],
    isEnabled: true,
    state: 'initializing',
    ...overrides,
  };
}

describe('PredictionModel aggregate', () => {
  describe('enable() and disable()', () => {
    it('should set isEnabled=true and state=active on enable()', () => {
      const model = new PredictionModel(makeProps({ isEnabled: false, state: 'initializing' }));
      model.enable();
      expect(model.isEnabled).toBe(true);
      expect(model.state).toBe('active');
    });

    it('should set isEnabled=false on disable()', () => {
      const model = new PredictionModel(makeProps({ isEnabled: true, state: 'active' }));
      model.disable();
      expect(model.isEnabled).toBe(false);
    });
  });

  describe('markEvaluated()', () => {
    it('should transition from initializing to active and clear errorMessage', () => {
      const model = new PredictionModel(makeProps({ state: 'initializing' }));
      model.markEvaluated();
      expect(model.state).toBe('active');
      expect(model.errorMessage).toBeUndefined();
      expect(model.lastEvaluatedAt).toBeDefined();
    });

    it('should not change state when already active', () => {
      const model = new PredictionModel(makeProps({ state: 'active' }));
      model.markEvaluated();
      expect(model.state).toBe('active');
    });

    it('should emit PredictionEvaluatedEvent', () => {
      const model = new PredictionModel(makeProps({ state: 'active' }));
      model.markEvaluated();
      const events = model.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0].constructor.name).toBe('PredictionEvaluatedEvent');
    });
  });

  describe('markError()', () => {
    it('should transition to error state and store message', () => {
      const model = new PredictionModel(makeProps({ state: 'active' }));
      model.markError('ClickHouse connection refused');
      expect(model.state).toBe('error');
      expect(model.errorMessage).toBe('ClickHouse connection refused');
    });
  });

  describe('notifyHighRisk()', () => {
    it('should emit HighRiskPredictedEvent', () => {
      const model = new PredictionModel(makeProps({ state: 'active', alertThreshold: 0.85 }));
      model.notifyHighRisk('node-1', '6h', 0.92, 0.2, 'critical', 21600);
      const events = model.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0].constructor.name).toBe('HighRiskPredictedEvent');
    });
  });

  describe('update()', () => {
    it('should update specified fields without touching unrelated fields', () => {
      const model = new PredictionModel(makeProps({ alertThreshold: 0.9 }));
      model.update({ alertThreshold: 0.95, name: 'Updated Name' });
      expect(model.alertThreshold).toBe(0.95);
      expect(model.name).toBe('Updated Name');
      expect(model.algorithm).toBe('linear-regression');
    });

    it('should ignore undefined values in update()', () => {
      const model = new PredictionModel(makeProps({ name: 'Original' }));
      model.update({ name: undefined });
      expect(model.name).toBe('Original');
    });
  });

  describe('getters', () => {
    it('should return empty array for notificationChannelIds when not set', () => {
      const model = new PredictionModel(makeProps({ notificationChannelIds: undefined as any }));
      expect(model.notificationChannelIds).toEqual([]);
    });

    it('should expose toProps() returning plain object copy', () => {
      const model = new PredictionModel(makeProps({ description: 'test desc' }));
      const plain = model.toProps();
      expect(plain.description).toBe('test desc');
      expect(plain.id).toBe('model-1');
    });
  });
});
