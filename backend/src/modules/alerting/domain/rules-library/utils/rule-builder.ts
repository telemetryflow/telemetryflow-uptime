/**
 * Fluent builder for creating alert rule templates
 */

import {
  AlertRuleTemplate,
  AlertConditionTemplate,
  AlertSeverity,
  AlertSourceType,
  QueryLanguage,
  RuleCategory,
  DefaultDurations,
  DefaultIntervals,
} from '../types';
import { v4 as uuidv4 } from 'uuid';
import { DomainError } from "@/shared/errors";

export class AlertRuleBuilder {
  private rule: Partial<AlertRuleTemplate>;

  constructor(id?: string) {
    this.rule = {
      id: id || uuidv4(),
      conditions: [],
      labels: {},
      annotations: {},
      evaluationInterval: DefaultIntervals.NORMAL,
      forDuration: DefaultDurations.MEDIUM,
      enabled: true,
      sourceType: AlertSourceType.UPTIME,
      queryLanguage: QueryLanguage.CONDITION,
    };
  }

  /** Create a new builder instance */
  static create(id?: string): AlertRuleBuilder {
    return new AlertRuleBuilder(id);
  }

  /** Set the rule name */
  name(name: string): AlertRuleBuilder {
    this.rule.name = name;
    return this;
  }

  /** Set the rule description */
  description(description: string): AlertRuleBuilder {
    this.rule.description = description;
    return this;
  }

  /** Set the rule category */
  category(category: RuleCategory, subcategory?: string): AlertRuleBuilder {
    this.rule.category = category;
    this.rule.subcategory = subcategory;
    return this;
  }

  /** Set the severity */
  severity(severity: AlertSeverity): AlertRuleBuilder {
    this.rule.severity = severity;
    return this;
  }

  /** Add a condition */
  condition(condition: AlertConditionTemplate): AlertRuleBuilder {
    this.rule.conditions = [...(this.rule.conditions || []), condition];
    return this;
  }

  /** Set all conditions */
  conditions(conditions: AlertConditionTemplate[]): AlertRuleBuilder {
    this.rule.conditions = conditions;
    return this;
  }

  /** Set the evaluation interval */
  evaluationInterval(interval: string): AlertRuleBuilder {
    this.rule.evaluationInterval = interval;
    return this;
  }

  /** Set the for duration (how long condition must be true) */
  forDuration(duration: string): AlertRuleBuilder {
    this.rule.forDuration = duration;
    return this;
  }

  /** Add a label */
  label(key: string, value: string): AlertRuleBuilder {
    this.rule.labels = { ...this.rule.labels, [key]: value };
    return this;
  }

  /** Add multiple labels */
  labels(labels: Record<string, string>): AlertRuleBuilder {
    this.rule.labels = { ...this.rule.labels, ...labels };
    return this;
  }

  /** Add an annotation */
  annotation(key: string, value: string): AlertRuleBuilder {
    this.rule.annotations = { ...this.rule.annotations, [key]: value };
    return this;
  }

  /** Add multiple annotations */
  annotations(annotations: Record<string, string>): AlertRuleBuilder {
    this.rule.annotations = { ...this.rule.annotations, ...annotations };
    return this;
  }

  /** Set the runbook URL */
  runbook(url: string): AlertRuleBuilder {
    this.rule.runbook = url;
    return this;
  }

  /** Set the source reference */
  source(name: string, url?: string): AlertRuleBuilder {
    this.rule.source = { name, url };
    return this;
  }

  /** Set the alert source type (uptime, status-page, custom) */
  sourceType(sourceType: AlertSourceType): AlertRuleBuilder {
    this.rule.sourceType = sourceType;
    return this;
  }

  /** Set enabled status */
  enabled(enabled: boolean): AlertRuleBuilder {
    this.rule.enabled = enabled;
    return this;
  }

  /** Build the alert rule template */
  build(): AlertRuleTemplate {
    if (!this.rule.name) {
      throw new DomainError('Alert rule name is required', "ALERT_RULE_NAME_IS_REQUIRED");
    }
    if (!this.rule.category) {
      throw new DomainError('Alert rule category is required', "ALERT_RULE_CATEGORY_IS_REQUIRED");
    }
    if (!this.rule.severity) {
      throw new DomainError('Alert rule severity is required', "ALERT_RULE_SEVERITY_IS_REQUIRED");
    }
    if (!this.rule.conditions || this.rule.conditions.length === 0) {
      throw new DomainError('Alert rule must have at least one condition', "ALERT_RULE_MUST_HAVE_AT_LEAST_ONE_CONDITION");
    }

    return this.rule as AlertRuleTemplate;
  }
}

/**
 * Helper functions to create common rule patterns
 */
export const RulePatterns = {
  /** Create a threshold-based rule (defaults to the uptime source). */
  threshold(options: {
    id: string;
    name: string;
    description: string;
    category: RuleCategory;
    severity: AlertSeverity;
    metric: string;
    operator: 'gt' | 'gte' | 'lt' | 'lte';
    threshold: number;
    duration?: string;
    sourceType?: AlertSourceType;
  }): AlertRuleTemplate {
    return AlertRuleBuilder.create(options.id)
      .name(options.name)
      .description(options.description)
      .category(options.category)
      .severity(options.severity)
      .sourceType(options.sourceType || AlertSourceType.UPTIME)
      .condition({
        metric: options.metric,
        aggregation: 'last',
        operator: options.operator,
        threshold: options.threshold,
        duration: options.duration || DefaultDurations.MEDIUM,
      })
      .source('TelemetryFlow Uptime')
      .build();
  },
};
