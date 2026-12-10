/**
 * AI Observability — Findings service (Wave 7).
 *
 * Derives "review-ready finding" cards ON READ from the existing per-model
 * cost/latency anomaly signal (IAiObsMetricsRepository.getAnomalies) — no new
 * table, no persisted state. Each anomalous model/metric pair becomes a finding
 * with a title, severity, delta and timestamp for the AI Monitors surface.
 */
import { Inject, Injectable } from "@nestjs/common";
import {
  AI_OBS_METRICS_REPOSITORY,
  type IAiObsMetricsRepository,
  type ModelAnomaly,
} from "../../domain/repositories/IAiObsMetricsRepository";

export type FindingSeverity = "critical" | "warning" | "info";

export interface AiObsFinding {
  id: string;
  title: string;
  severity: FindingSeverity;
  metric: "cost" | "latency";
  modelId: string;
  currentMean: number;
  priorMean: number;
  pctChange: number;
  zScore: number;
  detectedAt: number;
}

export interface AiObsFindingsResult {
  findings: AiObsFinding[];
  counts: {
    total: number;
    critical: number;
    warning: number;
    info: number;
  };
  windowFrom: number;
  windowTo: number;
}

@Injectable()
export class AiObsFindingsService {
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly metrics: IAiObsMetricsRepository,
  ) {}

  async getFindings(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<AiObsFindingsResult> {
    const result = await this.metrics.getAnomalies(organizationId, from, to);
    const detectedAt = to.getTime();

    const findings: AiObsFinding[] = result.anomalies
      .filter((a) => a.isAnomaly)
      .map((a) => this.toFinding(a, detectedAt));

    const counts = {
      total: findings.length,
      critical: findings.filter((f) => f.severity === "critical").length,
      warning: findings.filter((f) => f.severity === "warning").length,
      info: findings.filter((f) => f.severity === "info").length,
    };

    return {
      findings,
      counts,
      windowFrom: from.getTime(),
      windowTo: to.getTime(),
    };
  }

  private toFinding(a: ModelAnomaly, detectedAt: number): AiObsFinding {
    const severity = this.severity(a);
    const direction = a.pctChange >= 0 ? "increase" : "decrease";
    const title = `${a.metric === "cost" ? "Cost" : "Latency"} ${direction} on ${a.modelId}`;
    return {
      id: `${a.modelId}:${a.metric}`,
      title,
      severity,
      metric: a.metric,
      modelId: a.modelId,
      currentMean: a.currentMean,
      priorMean: a.priorMean,
      pctChange: a.pctChange,
      zScore: a.zScore,
      detectedAt,
    };
  }

  private severity(a: ModelAnomaly): FindingSeverity {
    const absZ = Math.abs(a.zScore);
    if (absZ >= 3 || Math.abs(a.pctChange) >= 100) return "critical";
    if (absZ >= 2 || Math.abs(a.pctChange) >= 50) return "warning";
    return "info";
  }
}
