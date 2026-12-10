/**
 * AnomalyScore Value Object
 * Represents a normalized anomaly score (0-1) with sigma level
 */
export class AnomalyScore {
  /** Normalized score between 0 (normal) and 1 (highly anomalous) */
  readonly score: number;

  /** Z-score / sigma distance from baseline mean */
  readonly sigma: number;

  constructor(score: number, sigma: number) {
    if (score < 0 || score > 1) {
      throw new Error(
        `AnomalyScore.score must be between 0 and 1, got ${score}`,
      );
    }
    this.score = score;
    this.sigma = sigma;
  }

  static fromZScore(zScore: number, maxSigma = 10): AnomalyScore {
    const normalizedScore = Math.min(Math.abs(zScore) / maxSigma, 1);
    return new AnomalyScore(normalizedScore, zScore);
  }

  isAnomaly(threshold = 0.5): boolean {
    return this.score >= threshold;
  }
}
