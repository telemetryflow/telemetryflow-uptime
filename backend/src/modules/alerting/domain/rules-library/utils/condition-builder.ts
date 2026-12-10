/**
 * Fluent builder for creating alert conditions
 */

import {
  AlertConditionTemplate,
  ConditionOperator,
  ConditionAggregation,
  DefaultDurations,
} from '../types';
import { DomainError } from "@/shared/errors";

export class ConditionBuilder {
  private condition: Partial<AlertConditionTemplate>;

  constructor() {
    this.condition = {
      aggregation: 'avg',
      duration: DefaultDurations.MEDIUM,
      labels: {},
    };
  }

  /**
   * Create a new builder instance
   */
  static create(): ConditionBuilder {
    return new ConditionBuilder();
  }

  /**
   * Set the metric name
   */
  metric(metric: string): ConditionBuilder {
    this.condition.metric = metric;
    return this;
  }

  /**
   * Set the aggregation function
   */
  aggregation(aggregation: ConditionAggregation): ConditionBuilder {
    this.condition.aggregation = aggregation;
    return this;
  }

  /**
   * Set the comparison operator
   */
  operator(operator: ConditionOperator): ConditionBuilder {
    this.condition.operator = operator;
    return this;
  }

  /**
   * Set the threshold value
   */
  threshold(threshold: number): ConditionBuilder {
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Set the duration window
   */
  duration(duration: string): ConditionBuilder {
    this.condition.duration = duration;
    return this;
  }

  /**
   * Add a label filter
   */
  label(key: string, value: string): ConditionBuilder {
    this.condition.labels = { ...this.condition.labels, [key]: value };
    return this;
  }

  /**
   * Add multiple label filters
   */
  labels(labels: Record<string, string>): ConditionBuilder {
    this.condition.labels = { ...this.condition.labels, ...labels };
    return this;
  }

  // Shorthand methods for common operators

  /**
   * Greater than
   */
  gt(threshold: number): ConditionBuilder {
    this.condition.operator = 'gt';
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Greater than or equal
   */
  gte(threshold: number): ConditionBuilder {
    this.condition.operator = 'gte';
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Less than
   */
  lt(threshold: number): ConditionBuilder {
    this.condition.operator = 'lt';
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Less than or equal
   */
  lte(threshold: number): ConditionBuilder {
    this.condition.operator = 'lte';
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Equal to
   */
  eq(threshold: number): ConditionBuilder {
    this.condition.operator = 'eq';
    this.condition.threshold = threshold;
    return this;
  }

  /**
   * Not equal to
   */
  neq(threshold: number): ConditionBuilder {
    this.condition.operator = 'neq';
    this.condition.threshold = threshold;
    return this;
  }

  // Shorthand methods for common aggregations

  /**
   * Average aggregation
   */
  avg(): ConditionBuilder {
    this.condition.aggregation = 'avg';
    return this;
  }

  /**
   * Sum aggregation
   */
  sum(): ConditionBuilder {
    this.condition.aggregation = 'sum';
    return this;
  }

  /**
   * Max aggregation
   */
  max(): ConditionBuilder {
    this.condition.aggregation = 'max';
    return this;
  }

  /**
   * Min aggregation
   */
  min(): ConditionBuilder {
    this.condition.aggregation = 'min';
    return this;
  }

  /**
   * Count aggregation
   */
  count(): ConditionBuilder {
    this.condition.aggregation = 'count';
    return this;
  }

  /**
   * Rate aggregation
   */
  rate(): ConditionBuilder {
    this.condition.aggregation = 'rate';
    return this;
  }

  /**
   * P50 (median) percentile aggregation
   */
  p50(): ConditionBuilder {
    this.condition.aggregation = 'p50';
    return this;
  }

  /**
   * P90 percentile aggregation
   */
  p90(): ConditionBuilder {
    this.condition.aggregation = 'p90';
    return this;
  }

  /**
   * P95 percentile aggregation
   */
  p95(): ConditionBuilder {
    this.condition.aggregation = 'p95';
    return this;
  }

  /**
   * P99 percentile aggregation
   */
  p99(): ConditionBuilder {
    this.condition.aggregation = 'p99';
    return this;
  }

  /**
   * Last value
   */
  last(): ConditionBuilder {
    this.condition.aggregation = 'last';
    return this;
  }

  /**
   * Build the condition
   */
  build(): AlertConditionTemplate {
    if (!this.condition.metric) {
      throw new DomainError('Condition metric is required', "CONDITION_METRIC_IS_REQUIRED");
    }
    if (this.condition.operator === undefined) {
      throw new DomainError('Condition operator is required', "CONDITION_OPERATOR_IS_REQUIRED");
    }
    if (this.condition.threshold === undefined) {
      throw new DomainError('Condition threshold is required', "CONDITION_THRESHOLD_IS_REQUIRED");
    }

    return this.condition as AlertConditionTemplate;
  }
}

/**
 * Common condition patterns
 */
export const ConditionPatterns = {
  /** Lowest availability (%) across monitors over the evaluation window. */
  availabilityBelow: (threshold: number, duration = '5m') =>
    ConditionBuilder.create()
      .metric('uptime_availability_percent')
      .min()
      .lt(threshold)
      .duration(duration)
      .build(),

  /** Number of monitors whose latest check failed. */
  monitorsDown: (threshold = 0, duration = '1m') =>
    ConditionBuilder.create()
      .metric('uptime_monitors_down')
      .last()
      .gt(threshold)
      .duration(duration)
      .build(),

  /** Slowest monitor average response time (ms) over the window. */
  responseTimeAbove: (thresholdMs: number, duration = '5m') =>
    ConditionBuilder.create()
      .metric('uptime_response_time_ms')
      .avg()
      .gt(thresholdMs)
      .duration(duration)
      .build(),

  /** Fewest days until an SSL certificate expires across monitors. */
  sslExpiresWithin: (days: number, duration = '5m') =>
    ConditionBuilder.create()
      .metric('ssl_days_remaining')
      .last()
      .lt(days)
      .duration(duration)
      .build(),
};
