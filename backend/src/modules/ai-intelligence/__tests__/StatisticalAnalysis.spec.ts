import { StatisticalAnalysisService } from '../anomaly-detection/application/services/StatisticalAnalysis.service';
import type { BaselineStats } from '../anomaly-detection/application/services/StatisticalAnalysis.service';
import type { BaselineConfig } from '../anomaly-detection/domain/value-objects/BaselineConfig';

const DEFAULT_CONFIG: BaselineConfig = {
  lookbackWeeks: 4,
  temporalSegmentation: true,
  warningSigma: 3.0,
  criticalSigma: 5.0,
  minDataPoints: 30,
  stddevFloor: 0.001,
};

const BASELINE: BaselineStats = {
  mean: 50,
  stddev: 10,
  median: 49,
  p05: 30,
  p95: 70,
  iqr: 20,
  sampleCount: 200,
};

describe('StatisticalAnalysisService', () => {
  let service: StatisticalAnalysisService;

  beforeEach(() => {
    service = new StatisticalAnalysisService();
  });

  describe('evaluateMetric (Z-score)', () => {
    it('should return no anomaly for value within warning sigma', () => {
      // value exactly at mean — z-score 0
      const result = service.evaluateMetric(50, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(false);
      expect(result.severity).toBeNull();
      expect(result.zScore).toBeCloseTo(0);
    });

    it('should return warning severity for value between warning and critical sigma', () => {
      // mean + 4 stddev = 90 (between warning=3 and critical=5)
      const result = service.evaluateMetric(90, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(true);
      expect(result.severity).toBe('warning');
      expect(result.sigmaLevel).toBeCloseTo(4);
    });

    it('should return critical severity for value beyond critical sigma', () => {
      // mean + 6 stddev = 110 (beyond critical=5)
      const result = service.evaluateMetric(110, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(true);
      expect(result.severity).toBe('critical');
    });

    it('should use stddevFloor when baseline stddev is near zero', () => {
      const nearZeroBaseline = { ...BASELINE, stddev: 0 };
      // Without stddevFloor, division by zero would give Infinity
      const result = service.evaluateMetric(51, nearZeroBaseline, DEFAULT_CONFIG);
      expect(Number.isFinite(result.zScore)).toBe(true);
      expect(result.anomalyScore).toBeLessThanOrEqual(1);
    });

    it('should cap anomalyScore at 1', () => {
      // Extremely high value — score should not exceed 1
      const result = service.evaluateMetric(10000, BASELINE, DEFAULT_CONFIG);
      expect(result.anomalyScore).toBeLessThanOrEqual(1);
    });

    it('should detect negative-direction anomalies', () => {
      // mean - 4 stddev = 10 — warning sigma triggered
      const result = service.evaluateMetric(10, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(true);
      expect(result.zScore).toBeLessThan(0);
    });
  });

  describe('evaluateStaticThreshold', () => {
    it('should return no anomaly for value below p95', () => {
      const result = service.evaluateStaticThreshold(60, BASELINE);
      expect(result.isAnomaly).toBe(false);
    });

    it('should return warning for value 50% above p95', () => {
      // p95=70, 1.5x = 105
      const result = service.evaluateStaticThreshold(105, BASELINE);
      expect(result.isAnomaly).toBe(true);
    });

    it('should return critical for value more than 2x above p95', () => {
      // p95=70, 2x = 140
      const result = service.evaluateStaticThreshold(150, BASELINE);
      expect(result.severity).toBe('critical');
    });

    it('should handle zero threshold gracefully', () => {
      const zeroBaseline = { ...BASELINE, p95: 0 };
      const result = service.evaluateStaticThreshold(100, zeroBaseline);
      expect(result.isAnomaly).toBe(false);
      expect(result.anomalyScore).toBe(0);
    });
  });

  describe('evaluateIQR', () => {
    it('should return no anomaly for value within fences', () => {
      // IQR=20, upper fence = p95 + 1.5*IQR = 70 + 30 = 100; value=80
      const result = service.evaluateIQR(80, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(false);
    });

    it('should return warning anomaly for value beyond upper IQR fence', () => {
      // upper fence = 100, value = 110 > fence
      const result = service.evaluateIQR(110, BASELINE, DEFAULT_CONFIG);
      expect(result.isAnomaly).toBe(true);
      expect(result.severity).toBe('warning');
    });

    it('should return critical for value beyond critical upper IQR fence', () => {
      // critical upper fence = p95 + 3.0*IQR = 70 + 60 = 130; value = 200
      const result = service.evaluateIQR(200, BASELINE, DEFAULT_CONFIG);
      expect(result.severity).toBe('critical');
    });

    it('should cap anomalyScore at 1', () => {
      const result = service.evaluateIQR(99999, BASELINE, DEFAULT_CONFIG);
      expect(result.anomalyScore).toBeLessThanOrEqual(1);
    });
  });
});
