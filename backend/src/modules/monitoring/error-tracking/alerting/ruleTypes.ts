/**
 * Error Tracking alert rule types (spec §14.2: frequency, users, release.new_issues).
 *
 * Self-contained inside the error-tracking module — the central alerting engine
 * (backend/src/modules/alerting) will call these evaluators and dispatch the
 * domain events; wiring into the alert scheduler/notification pipeline is a
 * documented follow-up. Shapes mirror the alerting rules-library (severity, a
 * threshold + comparator + window) without importing that module.
 */

export type ErrorAlertRuleType =
  | "error.issue.frequency"
  | "error.issue.users"
  | "release.new_issues";

export type Comparator = "gt" | "gte";

export type ErrorAlertSeverity = "critical" | "warning" | "info";

/** Tunable params for an error alert rule instance. */
export interface ErrorAlertRuleParams {
  /** Numeric threshold the measured value is compared against. */
  threshold: number;
  /** Rolling evaluation window in minutes (not used by release.new_issues). */
  windowMinutes: number;
  /** How the measured value is compared to the threshold. */
  comparator: Comparator;
}

/** A rule instance = its type + the tuned params + which issue/release it targets. */
export interface ErrorAlertRule extends ErrorAlertRuleParams {
  type: ErrorAlertRuleType;
}

/** Catalog entry describing a rule type (for the config UI / defaults). */
export interface ErrorAlertRuleTypeDef {
  id: ErrorAlertRuleType;
  label: string;
  description: string;
  severity: ErrorAlertSeverity;
  defaultParams: ErrorAlertRuleParams;
}

export const ERROR_ALERT_RULE_TYPES: Record<
  ErrorAlertRuleType,
  ErrorAlertRuleTypeDef
> = {
  "error.issue.frequency": {
    id: "error.issue.frequency",
    label: "Issue event frequency",
    description:
      "Fire when an issue receives at least N events within the rolling window.",
    severity: "warning",
    defaultParams: { threshold: 100, windowMinutes: 60, comparator: "gte" },
  },
  "error.issue.users": {
    id: "error.issue.users",
    label: "Affected users",
    description:
      "Fire when an issue affects at least N distinct users within the rolling window.",
    severity: "critical",
    defaultParams: { threshold: 50, windowMinutes: 60, comparator: "gte" },
  },
  "release.new_issues": {
    id: "release.new_issues",
    label: "New issues in release",
    description:
      "Fire when a release introduces at least N brand-new issues (first seen in the release).",
    severity: "warning",
    defaultParams: { threshold: 10, windowMinutes: 0, comparator: "gte" },
  },
};

/** Outcome of evaluating a single rule against measured stats. */
export interface RuleEvalResult {
  firing: boolean;
  value: number;
  threshold: number;
  reason: string;
}
