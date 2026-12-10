import { Injectable } from "@nestjs/common";
import type { HealthStatus } from "../../domain/value-objects/HealthStatus";

export interface HealthMetrics {
  cpuUtilization: number;
  memoryUtilization: number;
  diskUtilization: number;
  errorRate: number;
  anomalyCount: number;
}

export interface HealthScoreResult {
  score: number;
  status: HealthStatus;
}

@Injectable()
export class HealthScoringService {
  private readonly WEIGHTS = {
    cpu: 0.25,
    memory: 0.25,
    disk: 0.15,
    errorRate: 0.20,
    anomalyCount: 0.15,
  };

  computeHealthScore(metrics: HealthMetrics): HealthScoreResult {
    const cpuScore = Math.max(0, 100 - metrics.cpuUtilization);
    const memoryScore = Math.max(0, 100 - metrics.memoryUtilization);
    const diskScore = Math.max(0, 100 - metrics.diskUtilization);
    const errorScore = Math.max(0, 100 - metrics.errorRate);
    const anomalyScore = Math.max(0, 100 - Math.min(metrics.anomalyCount * 10, 100));

    const score = Math.round(
      cpuScore * this.WEIGHTS.cpu +
      memoryScore * this.WEIGHTS.memory +
      diskScore * this.WEIGHTS.disk +
      errorScore * this.WEIGHTS.errorRate +
      anomalyScore * this.WEIGHTS.anomalyCount,
    );

    return { score, status: this.scoreToStatus(score) };
  }

  computeFromFailureProbability(failureProbability: number): HealthScoreResult {
    const score = Math.round(Math.max(0, 100 - failureProbability * 100));
    return { score, status: this.scoreToStatus(score) };
  }

  private scoreToStatus(score: number): HealthStatus {
    if (score >= 80) return "healthy";
    if (score >= 60) return "warning";
    if (score >= 40) return "degrading";
    if (score >= 20) return "critical";
    return "failing";
  }
}
