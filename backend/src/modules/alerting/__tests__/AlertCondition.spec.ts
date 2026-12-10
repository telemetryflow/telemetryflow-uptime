import {
  AlertCondition,
  AlertConditionProps,
  ConditionAggregation,
  ConditionOperator,
} from '../domain/value-objects/AlertCondition';

const validProps: AlertConditionProps = {
  metric: 'system.cpu.usage',
  aggregation: ConditionAggregation.AVG,
  operator: ConditionOperator.GREATER_THAN,
  threshold: 85,
  duration: '5m',
};

describe('AlertCondition value object', () => {
  describe('create()', () => {
    it('should create a condition from valid props', () => {
      // Arrange & Act
      const condition = AlertCondition.create(validProps);

      // Assert
      expect(condition.getMetric()).toBe('system.cpu.usage');
      expect(condition.getThreshold()).toBe(85);
      expect(condition.getOperator()).toBe(ConditionOperator.GREATER_THAN);
    });

    it('should preserve aggregation', () => {
      const condition = AlertCondition.create(validProps);
      expect(condition.getAggregation()).toBe(ConditionAggregation.AVG);
    });

    it('should preserve duration', () => {
      const condition = AlertCondition.create(validProps);
      expect(condition.getDuration()).toBe('5m');
    });
  });

  describe('toJSON()', () => {
    it('should return an object matching the original props', () => {
      const condition = AlertCondition.create(validProps);
      const props = condition.toJSON();
      expect(props.metric).toBe(validProps.metric);
      expect(props.threshold).toBe(validProps.threshold);
      expect(props.aggregation).toBe(validProps.aggregation);
    });
  });

  describe('operator variants', () => {
    it('should support LESS_THAN operator', () => {
      const condition = AlertCondition.create({
        ...validProps,
        operator: ConditionOperator.LESS_THAN,
        threshold: 10,
      });
      expect(condition.getOperator()).toBe(ConditionOperator.LESS_THAN);
    });

    it('should support P99 aggregation', () => {
      const condition = AlertCondition.create({
        ...validProps,
        aggregation: ConditionAggregation.P99,
      });
      expect(condition.getAggregation()).toBe(ConditionAggregation.P99);
    });
  });
});
