/**
 * BaselineConfig Value Object
 * Configuration for baseline computation
 */
export interface BaselineConfig {
  lookbackWeeks: number;
  temporalSegmentation: boolean;
  warningSigma: number;
  criticalSigma: number;
  minDataPoints: number;
  stddevFloor: number;
}

export const DEFAULT_BASELINE_CONFIG: BaselineConfig = {
  lookbackWeeks: 4,
  temporalSegmentation: true,
  warningSigma: 3.0,
  criticalSigma: 5.0,
  minDataPoints: 30,
  stddevFloor: 0.001,
};
