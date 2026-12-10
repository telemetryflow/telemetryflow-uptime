import { Injectable } from "@nestjs/common";
import type { PredictionHorizon } from "../../domain/value-objects/PredictionHorizon";
import { HORIZON_MS } from "../../domain/value-objects/PredictionHorizon";

export interface DataPoint {
  timestamp: number;
  value: number;
}

export interface RegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
}

export interface HoltWintersState {
  level: number;
  trend: number;
}

export interface ForecastResult {
  predictedValue: number;
  failureProbability: number;
  timeToFailure: number | null;
  confidenceBounds: { upper: number; lower: number };
  rSquared: number;
}

@Injectable()
export class TrendForecastingService {
  private readonly RESOURCE_THRESHOLDS: Record<string, number> = {
    cpu: 95,
    memory: 90,
    disk: 85,
    network: 80,
    pod: 90,
    node: 90,
  };

  linearRegression(dataPoints: DataPoint[]): RegressionResult {
    const n = dataPoints.length;
    const sumX = dataPoints.reduce((s, p) => s + p.timestamp, 0);
    const sumY = dataPoints.reduce((s, p) => s + p.value, 0);
    const sumXY = dataPoints.reduce((s, p) => s + p.timestamp * p.value, 0);
    const sumX2 = dataPoints.reduce((s, p) => s + p.timestamp * p.timestamp, 0);

    const denom = n * sumX2 - sumX * sumX;
    if (denom === 0) return { slope: 0, intercept: sumY / n, rSquared: 0 };

    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    const meanY = sumY / n;
    const ssRes = dataPoints.reduce((s, p) => s + (p.value - (slope * p.timestamp + intercept)) ** 2, 0);
    const ssTot = dataPoints.reduce((s, p) => s + (p.value - meanY) ** 2, 0);
    const rSquared = ssTot > 0 ? 1 - ssRes / ssTot : 0;

    return { slope, intercept, rSquared };
  }

  holtWinters(
    dataPoints: DataPoint[],
    alpha: number,
    beta: number,
    _gamma: number,
  ): { state: HoltWintersState; rSquared: number } {
    if (dataPoints.length < 2) {
      return {
        state: { level: dataPoints[0]?.value ?? 0, trend: 0 },
        rSquared: 0,
      };
    }

    let level = dataPoints[0].value;
    let trend = dataPoints[1].value - dataPoints[0].value;
    let ssRes = 0;
    const meanY = dataPoints.reduce((s, p) => s + p.value, 0) / dataPoints.length;

    for (let i = 1; i < dataPoints.length; i++) {
      const prevLevel = level;
      const forecast = level + trend;
      ssRes += (dataPoints[i].value - forecast) ** 2;
      level = alpha * dataPoints[i].value + (1 - alpha) * (level + trend);
      trend = beta * (level - prevLevel) + (1 - beta) * trend;
    }

    const ssTot = dataPoints.reduce((s, p) => s + (p.value - meanY) ** 2, 0);
    const rSquared = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;

    return { state: { level, trend }, rSquared };
  }

  predictAtHorizon(
    regression: RegressionResult,
    horizonMs: number,
    currentTimestamp: number,
    threshold: number,
  ): ForecastResult {
    const targetTs = currentTimestamp + horizonMs;
    const predictedValue = Math.max(0, regression.slope * targetTs + regression.intercept);
    const failureProbability = Math.min(Math.max(predictedValue / threshold, 0), 1);

    let timeToFailure: number | null = null;
    if (regression.slope > 0) {
      const ttfTs = (threshold - regression.intercept) / regression.slope;
      const ttfMs = ttfTs - currentTimestamp;
      timeToFailure = ttfMs > 0 ? ttfMs / 1000 : 0;
    }

    const margin = (1 - regression.rSquared) * predictedValue * 0.2;
    return {
      predictedValue,
      failureProbability,
      timeToFailure,
      confidenceBounds: {
        upper: predictedValue + margin,
        lower: Math.max(0, predictedValue - margin),
      },
      rSquared: regression.rSquared,
    };
  }

  predictHoltWintersAtHorizon(
    state: HoltWintersState,
    horizonMs: number,
    avgIntervalMs: number,
    threshold: number,
    rSquared: number,
    currentValue: number,
  ): ForecastResult {
    const steps = Math.ceil(horizonMs / avgIntervalMs);
    const predictedValue = Math.max(0, state.level + steps * state.trend);
    const failureProbability = Math.min(Math.max(predictedValue / threshold, 0), 1);

    let timeToFailure: number | null = null;
    if (state.trend > 0) {
      const stepsToFail = (threshold - state.level) / state.trend;
      timeToFailure = Math.max(0, stepsToFail * avgIntervalMs) / 1000;
    }

    const margin = (1 - rSquared) * predictedValue * 0.2;
    return {
      predictedValue,
      failureProbability,
      timeToFailure,
      confidenceBounds: {
        upper: predictedValue + margin,
        lower: Math.max(0, predictedValue - margin),
      },
      rSquared,
    };
  }

  getThreshold(resourceType: string): number {
    return this.RESOURCE_THRESHOLDS[resourceType] ?? 90;
  }

  forecastAllHorizons(
    dataPoints: DataPoint[],
    horizons: PredictionHorizon[],
    resourceType: string,
    algorithm: string,
    holtWintersConfig: { alpha: number; beta: number; gamma: number },
  ): Map<PredictionHorizon, ForecastResult> {
    const threshold = this.getThreshold(resourceType);
    const now = Date.now();
    const results = new Map<PredictionHorizon, ForecastResult>();

    if (algorithm === "holt-winters") {
      const avgIntervalMs = dataPoints.length > 1
        ? (dataPoints[dataPoints.length - 1].timestamp - dataPoints[0].timestamp) / (dataPoints.length - 1)
        : 60_000;
      const { state, rSquared } = this.holtWinters(
        dataPoints,
        holtWintersConfig.alpha,
        holtWintersConfig.beta,
        holtWintersConfig.gamma,
      );
      for (const horizon of horizons) {
        results.set(
          horizon,
          this.predictHoltWintersAtHorizon(
            state,
            HORIZON_MS[horizon],
            avgIntervalMs,
            threshold,
            rSquared,
            dataPoints[dataPoints.length - 1]?.value ?? 0,
          ),
        );
      }
    } else {
      const regression = this.linearRegression(dataPoints);
      for (const horizon of horizons) {
        results.set(horizon, this.predictAtHorizon(regression, HORIZON_MS[horizon], now, threshold));
      }
    }

    return results;
  }
}
