/**
 * Query Definition Value Object
 *
 * TFO-Uptime alert rules are condition-based and scoped to two data sources:
 *  - uptime       → monitor check results (ClickHouse `uptime_checks`)
 *  - status-page  → status pages & incidents (PostgreSQL)
 */

import { AlertCondition, AlertConditionProps } from "./AlertCondition";
import { DomainError } from "@/shared/errors";

/**
 * Query Language Enum — only condition-based rules are supported.
 */
export enum QueryLanguage {
  CONDITION = "condition",
}

/**
 * Alert Source Type Enum
 * Identifies the source/origin of the alert data.
 */
export enum AlertSourceType {
  UPTIME = "uptime",
  STATUS_PAGE = "status-page",
  CUSTOM = "custom",
}

/**
 * Query Target Enum — the data set a rule is evaluated against.
 */
export enum QueryTarget {
  UPTIME = "uptime",
  STATUS_PAGE = "status-page",
}

/** Valid values for the `queryTarget` field (used by DTO validation). */
export const QUERY_TARGET_VALUES: readonly string[] = Object.values(QueryTarget);
/** Valid values for the `sourceType` field (used by DTO validation). */
export const ALERT_SOURCE_TYPE_VALUES: readonly string[] =
  Object.values(AlertSourceType);

/**
 * Query Definition Props
 */
export interface QueryDefinitionProps {
  language: QueryLanguage;
  target?: QueryTarget;
  conditions?: AlertConditionProps[];
  sourceType: AlertSourceType;
}

/**
 * Query Definition Value Object
 */
export class QueryDefinition {
  private constructor(
    private readonly language: QueryLanguage,
    private readonly sourceType: AlertSourceType,
    private readonly target: QueryTarget | undefined,
    private readonly conditions: AlertCondition[],
  ) {}

  /**
   * Create a QueryDefinition from props
   */
  static create(props: QueryDefinitionProps): QueryDefinition {
    if (!props.language) {
      throw new DomainError("Query language is required", "QUERY_LANGUAGE_IS_REQUIRED");
    }

    if (!props.sourceType) {
      throw new DomainError("Source type is required", "SOURCE_TYPE_IS_REQUIRED");
    }

    if (!props.conditions || props.conditions.length === 0) {
      throw new DomainError(
        "Conditions are required for condition-based queries",
        "CONDITIONS_ARE_REQUIRED_FOR_CONDITION_BASED_QUERIES",
      );
    }

    return new QueryDefinition(
      props.language,
      props.sourceType,
      props.target,
      props.conditions.map((c) => AlertCondition.create(c)),
    );
  }

  /**
   * Create a condition-based QueryDefinition
   */
  static fromConditions(
    conditions: AlertConditionProps[],
    sourceType: AlertSourceType = AlertSourceType.UPTIME,
    target: QueryTarget = QueryTarget.UPTIME,
  ): QueryDefinition {
    if (!conditions || conditions.length === 0) {
      throw new DomainError("At least one condition is required", "AT_LEAST_ONE_CONDITION_IS_REQUIRED");
    }

    return new QueryDefinition(
      QueryLanguage.CONDITION,
      sourceType,
      target,
      conditions.map((c) => AlertCondition.create(c)),
    );
  }

  /**
   * Convert from JSON
   */
  static fromJSON(json: QueryDefinitionProps): QueryDefinition {
    return QueryDefinition.create(json);
  }

  /**
   * Convert to JSON
   */
  toJSON(): QueryDefinitionProps {
    return {
      language: this.language,
      target: this.target,
      conditions: this.conditions.map((c) => c.toJSON()),
      sourceType: this.sourceType,
    };
  }

  // Getters
  getLanguage(): QueryLanguage {
    return this.language;
  }

  getSourceType(): AlertSourceType {
    return this.sourceType;
  }

  getTarget(): QueryTarget | undefined {
    return this.target;
  }

  getConditions(): AlertCondition[] {
    return [...this.conditions];
  }

  /**
   * Build a human-readable description
   */
  describe(): string {
    return this.conditions.map((c) => c.describe()).join(" AND ");
  }
}
