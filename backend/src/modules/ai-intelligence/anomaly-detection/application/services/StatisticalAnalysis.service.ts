/**
 * StatisticalAnalysis Service
 * Implements Z-score, IQR, and threshold-based anomaly detection
 */
import { Injectable } from '@nestjs/common';
import type { BaselineConfig } from '../../domain/value-objects/BaselineConfig';

export interface BaselineStats {
  mean: number;
  stddev: number;
  median: number;
  p05: number;
  p95: number;
  iqr: number;
  sampleCount: number;
}

export interface EvaluationResult {
  anomalyScore: number;
  zScore: number;
  sigmaLevel: number;
  severity: 'warning' | 'critical' | null;
  isAnomaly: boolean;
}

@Injectable()
export class StatisticalAnalysisService {
  /**
   * Z-score based evaluation with stddev floor
   */
  evaluateMetric(
    currentValue: number,
    baseline: BaselineStats,
    config: BaselineConfig,
  ): EvaluationResult {
    const effectiveStddev = Math.max(baseline.stddev, config.stddevFloor);
    const zScore = (currentValue - baseline.mean) / effectiveStddev;
    const absZ = Math.abs(zScore);

    // Normalize score 0-1 based on sigma level
    const anomalyScore = Math.min(absZ / 10, 1);

    let severity: 'warning' | 'critical' | null = null;
    if (absZ >= config.criticalSigma) {
      severity = 'critical';
    } else if (absZ >= config.warningSigma) {
      severity = 'warning';
    }

    return {
      anomalyScore,
      zScore,
      sigmaLevel: absZ,
      severity,
      isAnomaly: severity !== null,
    };
  }

  /**
   * Static threshold fallback for cold start (no baseline)
   */
  evaluateStaticThreshold(
    currentValue: number,
    baseline: BaselineStats,
  ): EvaluationResult {
    // Use p95 as static upper bound
    const threshold = baseline.p95;
    if (threshold === 0) {
      return { anomalyScore: 0, zScore: 0, sigmaLevel: 0, severity: null, isAnomaly: false };
    }

    const ratio = currentValue / threshold;
    const anomalyScore = Math.min(Math.max(ratio - 1, 0), 1);
    const isAnomaly = ratio > 1.5;

    return {
      anomalyScore,
      zScore: ratio - 1,
      sigmaLevel: (currentValue - baseline.mean) / Math.max(baseline.stddev, 0.001),
      severity: ratio > 2 ? 'critical' : isAnomaly ? 'warning' : null,
      isAnomaly,
    };
  }

  /**
   * IQR-based anomaly detection
   */
  evaluateIQR(
    currentValue: number,
    baseline: BaselineStats,
    config: BaselineConfig,
  ): EvaluationResult {
    const lowerFence = baseline.p05 - 1.5 * baseline.iqr;
    const upperFence = baseline.p95 + 1.5 * baseline.iqr;
    const criticalUpperFence = baseline.p95 + 3.0 * baseline.iqr;

    const isOutlier = currentValue < lowerFence || currentValue > upperFence;
    const isCritical = currentValue < lowerFence - baseline.iqr || currentValue > criticalUpperFence;

    // Distance from fence as score
    let distance = 0;
    if (currentValue > upperFence) {
      distance = (currentValue - upperFence) / Math.max(baseline.iqr, config.stddevFloor);
    } else if (currentValue < lowerFence) {
      distance = (lowerFence - currentValue) / Math.max(baseline.iqr, config.stddevFloor);
    }

    const anomalyScore = Math.min(distance / 5, 1);
    const zScore = (currentValue - baseline.mean) / Math.max(baseline.stddev, config.stddevFloor);

    return {
      anomalyScore,
      zScore,
      sigmaLevel: Math.abs(zScore),
      severity: isCritical ? 'critical' : isOutlier ? 'warning' : null,
      isAnomaly: isOutlier,
    };
  }
}
