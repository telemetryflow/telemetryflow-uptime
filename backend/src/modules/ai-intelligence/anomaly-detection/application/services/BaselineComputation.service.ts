/**
 * BaselineComputation Service
 * Computes temporal baselines from historical ClickHouse data
 */
import { Injectable, Logger, Inject } from '@nestjs/common';
import { BASELINE_REPOSITORY } from '../../domain/repositories/IBaselineRepository';
import type { IBaselineRepository, BaselineSegment } from '../../domain/repositories/IBaselineRepository';
import { AIClickHouseQueryService } from '../../../shared/services/AIClickHouseQuery.service';
import type { DetectionRule } from '../../domain/aggregates/DetectionRule';

@Injectable()
export class BaselineComputationService {
  private readonly logger = new Logger(BaselineComputationService.name);
  private readonly db = process.env.CLICKHOUSE_DB || 'telemetryflow_db';

  constructor(
    @Inject(BASELINE_REPOSITORY)
    private readonly baselineRepo: IBaselineRepository,
    private readonly chQuery: AIClickHouseQueryService,
  ) {}

  /**
   * Compute baseline segments for a detection rule
   * Groups metrics by day_of_week + hour_of_day over lookback weeks
   */
  async computeBaseline(rule: DetectionRule): Promise<BaselineSegment[]> {
    this.logger.log(`Computing baseline for rule ${rule.id} (${rule.metricName})`);

    try {
      const rawData = await this.chQuery.queryMetricsForBaseline(
        this.db,
        rule.organizationId,
        rule.metricName,
        rule.baselineConfig.lookbackWeeks,
      );

      if (rawData.length < rule.baselineConfig.minDataPoints) {
        this.logger.warn(`Insufficient data for baseline: ${rawData.length} < ${rule.baselineConfig.minDataPoints}`);
        return [];
      }

      // Group by (day_of_week, hour_of_day)
      const groups = new Map<string, number[]>();

      for (const row of rawData) {
        const key = `${row.day_of_week}:${row.hour_of_day}`;
        if (!groups.has(key)) {
          groups.set(key, []);
        }
        groups.get(key)!.push(row.value);
      }

      const segments: BaselineSegment[] = [];
      const now = new Date();

      for (const [key, values] of groups.entries()) {
        if (values.length < 5) continue; // Need at least 5 data points per segment

        const [dayStr, hourStr] = key.split(':');
        const sorted = [...values].sort((a, b) => a - b);
        const n = sorted.length;

        const mean = values.reduce((a, b) => a + b, 0) / n;
        const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n;
        const stddev = Math.sqrt(variance);
        const median = sorted[Math.floor(n / 2)];
        const p05 = sorted[Math.floor(n * 0.05)];
        const p95 = sorted[Math.floor(n * 0.95)];
        const q1 = sorted[Math.floor(n * 0.25)];
        const q3 = sorted[Math.floor(n * 0.75)];
        const iqr = q3 - q1;

        segments.push({
          organizationId: rule.organizationId,
          detectionRuleId: rule.id,
          metricName: rule.metricName,
          dayOfWeek: parseInt(dayStr),
          hourOfDay: parseInt(hourStr),
          mean,
          stddev,
          median,
          p05,
          p95,
          iqr,
          sampleCount: n,
          computedAt: now,
        });
      }

      if (segments.length > 0) {
        await this.baselineRepo.saveSegments(segments);
        this.logger.log(`Saved ${segments.length} baseline segments for rule ${rule.id}`);
      }

      return segments;
    } catch (error) {
      this.logger.error(`Failed to compute baseline for rule ${rule.id}: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }
}
