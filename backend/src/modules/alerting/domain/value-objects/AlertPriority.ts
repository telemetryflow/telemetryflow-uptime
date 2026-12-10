import { AlertSeverity } from "./AlertCondition";
import { DomainError } from "@/shared/errors";

/**
 * Alert priority levels (P1 highest urgency through P5 informational).
 *
 * Priority is an independent triage signal from severity: severity describes the
 * nature of the condition (critical/warning/info), while priority describes how
 * urgently a human must respond. Priority defaults are derived from severity but
 * may be overridden per alert rule.
 */
export enum AlertPriorityLevel {
  P1 = "P1",
  P2 = "P2",
  P3 = "P3",
  P4 = "P4",
  P5 = "P5",
}

const LEVEL_LABELS: Record<AlertPriorityLevel, string> = {
  [AlertPriorityLevel.P1]: "P1 — Critical",
  [AlertPriorityLevel.P2]: "P2 — High",
  [AlertPriorityLevel.P3]: "P3 — Medium",
  [AlertPriorityLevel.P4]: "P4 — Low",
  [AlertPriorityLevel.P5]: "P5 — Informational",
};

/**
 * Urgency weight used for comparison/sorting. P1 carries the highest weight.
 */
const LEVEL_WEIGHTS: Record<AlertPriorityLevel, number> = {
  [AlertPriorityLevel.P1]: 5,
  [AlertPriorityLevel.P2]: 4,
  [AlertPriorityLevel.P3]: 3,
  [AlertPriorityLevel.P4]: 2,
  [AlertPriorityLevel.P5]: 1,
};

const SEVERITY_TO_PRIORITY: Record<AlertSeverity, AlertPriorityLevel> = {
  [AlertSeverity.CRITICAL]: AlertPriorityLevel.P1,
  [AlertSeverity.WARNING]: AlertPriorityLevel.P3,
  [AlertSeverity.INFO]: AlertPriorityLevel.P5,
};

export class AlertPriority {
  private constructor(private readonly level: AlertPriorityLevel) {}

  /**
   * Create a priority from a P1-P5 level string (case-insensitive, trimmed).
   * Throws if the value is not a valid priority level.
   */
  static create(level: AlertPriorityLevel | string): AlertPriority {
    const normalized = AlertPriority.normalize(level);
    return new AlertPriority(normalized);
  }

  /**
   * Parse a string into a priority. Accepts "p1".."p5" in any case.
   */
  static fromString(value: string): AlertPriority {
    return AlertPriority.create(value);
  }

  /**
   * Derive a default priority from a severity level.
   */
  static fromSeverity(severity: AlertSeverity): AlertPriority {
    return new AlertPriority(SEVERITY_TO_PRIORITY[severity]);
  }

  /**
   * The default priority when none is specified (P3 — Medium).
   */
  static default(): AlertPriority {
    return new AlertPriority(AlertPriorityLevel.P3);
  }

  private static normalize(value: string): AlertPriorityLevel {
    if (typeof value !== "string") {
      throw new DomainError("AlertPriority must be a string (P1-P5)", "ALERT_PRIORITY_NOT_STRING");
    }
    const trimmed = value.trim().toUpperCase();
    if (!Object.values(AlertPriorityLevel).includes(trimmed as AlertPriorityLevel)) {
      throw new DomainError(
        `Invalid AlertPriority "${value}". Expected one of: P1, P2, P3, P4, P5`, "INVALID_ALERT_PRIORITY",
      );
    }
    return trimmed as AlertPriorityLevel;
  }

  toString(): string {
    return this.level;
  }

  toJSON(): string {
    return this.level;
  }

  getLevel(): AlertPriorityLevel {
    return this.level;
  }

  /**
   * Human-readable label, e.g. "P1 — Critical".
   */
  getLabel(): string {
    return LEVEL_LABELS[this.level];
  }

  /**
   * Numeric urgency weight (P1=5 ... P5=1). Higher means more urgent.
   */
  getWeight(): number {
    return LEVEL_WEIGHTS[this.level];
  }

  equals(other: AlertPriority): boolean {
    return this.level === other.level;
  }

  /**
   * Returns true when this priority is strictly more urgent than another.
   */
  isMoreUrgentThan(other: AlertPriority): boolean {
    return this.getWeight() > other.getWeight();
  }
}
