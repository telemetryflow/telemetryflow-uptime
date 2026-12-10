/**
 * LLMAnomaly Service
 * Thin wrapper calling LLM InsightGeneratorService with anomaly-detection context
 */
import { Injectable, Logger, Optional } from '@nestjs/common';
import type { AnomalyEvent } from '../../domain/entities/AnomalyEvent';

// InsightGeneratorService is lazily injected to avoid circular deps
export interface InsightGeneratorService {
  generateRootCauseAnalysis(context: Record<string, unknown>): Promise<string>;
}

export const INSIGHT_GENERATOR_SERVICE = 'INSIGHT_GENERATOR_SERVICE';

@Injectable()
export class LLMAnomalyService {
  private readonly logger = new Logger(LLMAnomalyService.name);

  constructor(
    @Optional()
    private readonly insightGenerator?: InsightGeneratorService,
  ) {}

  async analyzeAnomaly(event: AnomalyEvent, correlatedEvents: AnomalyEvent[] = []): Promise<string> {
    if (!this.insightGenerator) {
      return this.buildDefaultAnalysis(event);
    }

    try {
      const context = {
        contextType: 'anomaly-detection',
        event: {
          id: event.id,
          metricName: event.metricName,
          signalType: event.signalType,
          observedValue: event.observedValue,
          expectedValue: event.expectedValue,
          anomalyScore: event.anomalyScore,
          zScore: event.zScore,
          sigmaLevel: event.sigmaLevel,
          severity: event.severity,
          detectionMethod: event.detectionMethod,
          labels: event.labels,
          timestamp: event.timestamp,
        },
        correlatedEvents: correlatedEvents.map(e => ({
          metricName: e.metricName,
          signalType: e.signalType,
          severity: e.severity,
          anomalyScore: e.anomalyScore,
          timestamp: e.timestamp,
        })),
      };

      return await this.insightGenerator.generateRootCauseAnalysis(context);
    } catch (error) {
      this.logger.warn(`LLM analysis failed: ${error instanceof Error ? error.message : String(error)}`);
      return this.buildDefaultAnalysis(event);
    }
  }

  private buildDefaultAnalysis(event: AnomalyEvent): string {
    return [
      `Anomaly detected in metric "${event.metricName}" (${event.signalType}).`,
      `Observed value: ${event.observedValue.toFixed(4)}, Expected: ${event.expectedValue.toFixed(4)}.`,
      `Z-score: ${event.zScore.toFixed(2)} (${event.sigmaLevel.toFixed(1)}σ).`,
      `Severity: ${event.severity}. Detection method: ${event.detectionMethod}.`,
      `Investigate recent deployments, configuration changes, or resource constraints.`,
    ].join(' ');
  }
}
