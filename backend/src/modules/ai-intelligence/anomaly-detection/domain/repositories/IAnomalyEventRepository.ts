/**
 * IAnomalyEventRepository
 * Domain repository interface for AnomalyEvent (ClickHouse)
 */
import type { AnomalyEvent, AnomalyEventProps } from "../entities/AnomalyEvent";

export const ANOMALY_EVENT_REPOSITORY = Symbol("ANOMALY_EVENT_REPOSITORY");

export interface AnomalyEventFilter {
  organizationId: string;
  detectionRuleId?: string;
  severity?: string;
  signalType?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
}

export interface AnomalyStats {
  totalEvents24h: number;
  activeRules: number;
  avgScore24h: number;
  criticalCount24h: number;
  warningCount24h: number;
}

export interface AnomalyTimelinePoint {
  timestamp: string;
  count: number;
  avgScore: number;
  maxScore: number;
}

export interface IAnomalyEventRepository {
  insert(event: AnomalyEventProps): Promise<void>;
  findAll(
    filter: AnomalyEventFilter,
  ): Promise<{ items: AnomalyEvent[]; total: number }>;
  findById(id: string, organizationId: string): Promise<AnomalyEvent | null>;
  getStats(organizationId: string): Promise<AnomalyStats>;
  getTimeline(
    organizationId: string,
    from: Date,
    to: Date,
    interval?: string,
  ): Promise<AnomalyTimelinePoint[]>;
  updateLLMAnalysis(id: string, analysis: string): Promise<void>;
}
