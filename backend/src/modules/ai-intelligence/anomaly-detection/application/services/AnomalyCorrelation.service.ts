/**
 * AnomalyCorrelation Service
 * Correlates anomaly events across signal types to compute composite scores
 */
import { Injectable, Inject } from '@nestjs/common';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';
import type { AnomalyEvent } from '../../domain/entities/AnomalyEvent';

const SIGNAL_WEIGHTS: Record<string, number> = {
  metric: 0.3,
  log: 0.25,
  trace: 0.25,
};
const DEFAULT_WEIGHT = 0.2;

@Injectable()
export class AnomalyCorrelationService {
  constructor(
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly anomalyEventRepo: IAnomalyEventRepository,
  ) {}

  /**
   * Correlate events within a time window and return composite score
   */
  async correlateInWindow(
    events: AnomalyEvent[],
    windowMinutes = 5,
  ): Promise<{ compositeScore: number; correlatedIds: string[] }> {
    if (events.length === 0) {
      return { compositeScore: 0, correlatedIds: [] };
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - windowMinutes * 60 * 1000);
    const windowEvents = events.filter(e => e.timestamp >= windowStart);

    if (windowEvents.length === 0) {
      return { compositeScore: 0, correlatedIds: [] };
    }

    let weightedSum = 0;
    let totalWeight = 0;
    const correlatedIds: string[] = [];

    for (const event of windowEvents) {
      const weight = SIGNAL_WEIGHTS[event.signalType] ?? DEFAULT_WEIGHT;
      weightedSum += event.anomalyScore * weight;
      totalWeight += weight;
      correlatedIds.push(event.id);
    }

    const compositeScore = totalWeight > 0 ? Math.min(weightedSum / totalWeight, 1) : 0;

    return { compositeScore, correlatedIds };
  }

  /**
   * Find correlated anomaly IDs for a given event in a time window
   */
  async findCorrelatedEventIds(
    organizationId: string,
    currentEventId: string,
    windowMinutes = 5,
  ): Promise<string[]> {
    const from = new Date(Date.now() - windowMinutes * 60 * 1000);
    const { items } = await this.anomalyEventRepo.findAll({
      organizationId,
      from,
      pageSize: 50,
    });

    return items
      .filter(e => e.id !== currentEventId)
      .map(e => e.id);
  }
}
