import { AlertRule, AlertRuleState } from '../domain/aggregates/AlertRule';
import { AlertSeverity } from '../domain/value-objects/AlertCondition';

describe('AlertRule aggregate', () => {
  const baseParams = {
    organizationId: 'org-001',
    name: 'High CPU Alert',
    createdBy: 'user-001',
  };

  describe('create()', () => {
    it('should create an alert rule with default severity WARNING', () => {
      // Arrange & Act
      const rule = AlertRule.create(baseParams);

      // Assert
      expect(rule.getSeverity()).toBe(AlertSeverity.WARNING);
    });

    it('should create an alert rule with CRITICAL severity when specified', () => {
      const rule = AlertRule.create({
        ...baseParams,
        severity: AlertSeverity.CRITICAL,
      });
      expect(rule.getSeverity()).toBe(AlertSeverity.CRITICAL);
    });

    it('should be enabled by default', () => {
      const rule = AlertRule.create(baseParams);
      expect(rule.isEnabled()).toBe(true);
    });

    it('should start in OK state', () => {
      const rule = AlertRule.create(baseParams);
      expect(rule.getState()).toBe(AlertRuleState.OK);
    });

    it('should default evaluationInterval to 1m', () => {
      const rule = AlertRule.create(baseParams);
      expect(rule.getEvaluationInterval()).toBe('1m');
    });
  });

  describe('update() — query persistence', () => {
    it('persists queryString and queryLanguage on update (regression: edit dropped the query)', () => {
      const rule = AlertRule.create({
        ...baseParams,
        queryLanguage: 'promql',
        queryString: 'avg(cpu) > 90',
      });
      rule.update({ queryString: 'avg(cpu) > 95', queryLanguage: 'tfql' });
      expect(rule.getQueryString()).toBe('avg(cpu) > 95');
      expect(rule.getQueryLanguage()).toBe('tfql');
    });

    it('leaves queryString unchanged when not provided', () => {
      const rule = AlertRule.create({
        ...baseParams,
        queryLanguage: 'promql',
        queryString: 'avg(cpu) > 90',
      });
      rule.update({ name: 'Renamed' });
      expect(rule.getQueryString()).toBe('avg(cpu) > 90');
      expect(rule.getQueryLanguage()).toBe('promql');
    });
  });

  describe('disable()', () => {
    it('should set enabled to false', () => {
      const rule = AlertRule.create(baseParams);
      rule.disable();
      expect(rule.isEnabled()).toBe(false);
    });
  });

  describe('enable()', () => {
    it('should re-enable a disabled rule', () => {
      const rule = AlertRule.create(baseParams);
      rule.disable();
      rule.enable();
      expect(rule.isEnabled()).toBe(true);
    });
  });

  describe('domainEvents', () => {
    it('should return empty events immediately after create (no event on create for AlertRule)', () => {
      const rule = AlertRule.create(baseParams);
      // AlertRule does not emit an event on create — only on trigger
      expect(rule.domainEvents).toHaveLength(0);
    });
  });
});
