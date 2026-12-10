/**
 * ConfidenceLevel Enum
 * Represents the confidence level of an anomaly detection result
 */
export enum ConfidenceLevel {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  CRITICAL = "CRITICAL",
}

export function confidenceLevelFromScore(score: number): ConfidenceLevel {
  if (score >= 0.9) return ConfidenceLevel.CRITICAL;
  if (score >= 0.75) return ConfidenceLevel.HIGH;
  if (score >= 0.5) return ConfidenceLevel.MEDIUM;
  return ConfidenceLevel.LOW;
}
