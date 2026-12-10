import { AnomalyEvent } from '../anomaly-detection/domain/entities/AnomalyEvent';
import type { AnomalyEventProps } from '../anomaly-detection/domain/entities/AnomalyEvent';

function makeProps(overrides: Partial<AnomalyEventProps> = {}): AnomalyEventProps {
  return {
    id: 'event-1',
    organizationId: 'org-1',
    detectionRuleId: 'rule-1',
    metricName: 'system.cpu.utilization',
    signalType: 'metric',
    observedValue: 95.0,
    expectedValue: 50.0,
    anomalyScore: 0.9,
    zScore: 4.5,
    sigmaLevel: 4.5,
    severity: 'warning',
    detectionMethod: 'z-score',
    labels: { host: 'web-1' },
    resourceAttributes: { 'service.name': 'api' },
    correlatedSignals: [],
    timestamp: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('AnomalyEvent entity', () => {
  describe('create()', () => {
    it('should create an immutable event from props', () => {
      const props = makeProps();
      const event = AnomalyEvent.create(props);
      expect(event.id).toBe('event-1');
      expect(event.severity).toBe('warning');
      expect(event.observedValue).toBe(95.0);
    });

    it('should copy props so mutation of source does not affect entity', () => {
      const props = makeProps();
      const event = AnomalyEvent.create(props);
      props.severity = 'critical';
      expect(event.severity).toBe('warning');
    });
  });

  describe('getters', () => {
    it('should expose all mandatory fields', () => {
      const event = AnomalyEvent.create(makeProps());
      expect(event.organizationId).toBe('org-1');
      expect(event.detectionRuleId).toBe('rule-1');
      expect(event.metricName).toBe('system.cpu.utilization');
      expect(event.signalType).toBe('metric');
      expect(event.zScore).toBe(4.5);
      expect(event.sigmaLevel).toBe(4.5);
      expect(event.detectionMethod).toBe('z-score');
      expect(event.anomalyScore).toBe(0.9);
      expect(event.expectedValue).toBe(50.0);
    });

    it('should return undefined for optional workspaceId when not set', () => {
      const event = AnomalyEvent.create(makeProps({ workspaceId: undefined }));
      expect(event.workspaceId).toBeUndefined();
    });

    it('should return workspaceId when set', () => {
      const event = AnomalyEvent.create(makeProps({ workspaceId: 'ws-5' }));
      expect(event.workspaceId).toBe('ws-5');
    });

    it('should return undefined for llmAnalysis when not set', () => {
      const event = AnomalyEvent.create(makeProps());
      expect(event.llmAnalysis).toBeUndefined();
    });

    it('should return llmAnalysis string when set', () => {
      const event = AnomalyEvent.create(makeProps({ llmAnalysis: 'Root cause: OOM' }));
      expect(event.llmAnalysis).toBe('Root cause: OOM');
    });

    it('should return labels and resourceAttributes as-is', () => {
      const event = AnomalyEvent.create(makeProps({
        labels: { region: 'us-east-1' },
        resourceAttributes: { 'k8s.pod': 'api-xyz' },
      }));
      expect(event.labels).toEqual({ region: 'us-east-1' });
      expect(event.resourceAttributes).toEqual({ 'k8s.pod': 'api-xyz' });
    });

    it('should return correlatedSignals array', () => {
      const event = AnomalyEvent.create(makeProps({ correlatedSignals: ['sig-a', 'sig-b'] }));
      expect(event.correlatedSignals).toEqual(['sig-a', 'sig-b']);
    });

    it('should return timestamp as Date', () => {
      const ts = new Date('2026-06-15T12:00:00.000Z');
      const event = AnomalyEvent.create(makeProps({ timestamp: ts }));
      expect(event.timestamp).toEqual(ts);
    });
  });

  describe('toPlainObject()', () => {
    it('should return a plain object matching input props', () => {
      const props = makeProps({ workspaceId: 'ws-2', llmAnalysis: 'analysis text' });
      const event = AnomalyEvent.create(props);
      const plain = event.toPlainObject();
      expect(plain.id).toBe(props.id);
      expect(plain.workspaceId).toBe('ws-2');
      expect(plain.llmAnalysis).toBe('analysis text');
      expect(plain.correlatedSignals).toEqual([]);
    });
  });
});
