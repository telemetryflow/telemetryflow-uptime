/**
 * AnomalyEvaluation Scheduler
 * Runs every minute to evaluate active detection rules
 */
import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { v4 as uuidv4 } from 'uuid';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';
import { BASELINE_REPOSITORY } from '../../domain/repositories/IBaselineRepository';
import type { IBaselineRepository } from '../../domain/repositories/IBaselineRepository';
import { StatisticalAnalysisService } from '../../application/services/StatisticalAnalysis.service';
import { AnomalyCorrelationService } from '../../application/services/AnomalyCorrelation.service';
import { LLMAnomalyService } from '../../application/services/LLMAnomaly.service';
import { AIClickHouseQueryService } from '../../../shared/services/AIClickHouseQuery.service';
import { AnomalyEvent } from '../../domain/entities/AnomalyEvent';

@Injectable()
export class AnomalyEvaluationScheduler {
  private readonly logger = new Logger(AnomalyEvaluationScheduler.name);
  private readonly db = process.env.CLICKHOUSE_DB || 'telemetryflow_db';
  private running = false;

  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly eventRepo: IAnomalyEventRepository,
    @Inject(BASELINE_REPOSITORY)
    private readonly baselineRepo: IBaselineRepository,
    private readonly statsService: StatisticalAnalysisService,
    private readonly correlationService: AnomalyCorrelationService,
    private readonly llmService: LLMAnomalyService,
    private readonly chQuery: AIClickHouseQueryService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async evaluate(): Promise<void> {
    if (this.running) return;
    this.running = true;

    try {
      const rules = await this.ruleRepo.findEnabled();
      if (rules.length === 0) return;

      this.logger.debug(`Evaluating ${rules.length} active detection rules`);

      for (const rule of rules) {
        try {
          await this.evaluateRule(rule);
        } catch (err) {
          this.logger.warn(`Failed to evaluate rule ${rule.id}: ${err instanceof Error ? err.message : String(err)}`);
          rule.markError(err instanceof Error ? err.message : 'Evaluation error');
          await this.ruleRepo.update(rule);
        }
      }
    } finally {
      this.running = false;
    }
  }

  private async evaluateRule(rule: any): Promise<void> {
    const now = new Date();
    const dayOfWeek = now.getDay() + 1; // 1-7
    const hourOfDay = now.getHours();   // 0-23

    // Get current value — dispatch based on signal type
    let currentValue: number | null;
    if (rule.signalType === 'log') {
      currentValue = await this.chQuery.queryCurrentLogValue(
        this.db,
        rule.organizationId,
        rule.metricName,
      );
    } else if (rule.signalType === 'trace') {
      currentValue = await this.chQuery.queryCurrentTraceValue(
        this.db,
        rule.organizationId,
        rule.metricName,
      );
    } else {
      currentValue = await this.chQuery.queryCurrentMetricValue(
        this.db,
        rule.organizationId,
        rule.metricName,
      );
    }

    if (currentValue === null) return;

    // Get baseline for this time segment
    const baseline = await this.baselineRepo.findSegment(
      rule.organizationId,
      rule.id,
      dayOfWeek,
      hourOfDay,
    );

    if (!baseline) return; // No baseline yet

    // Evaluate
    const result = this.statsService.evaluateMetric(currentValue, {
      mean: baseline.mean,
      stddev: baseline.stddev,
      median: baseline.median,
      p05: baseline.p05,
      p95: baseline.p95,
      iqr: baseline.iqr,
      sampleCount: baseline.sampleCount,
    }, rule.baselineConfig);

    if (!result.isAnomaly) {
      rule.markEvaluated();
      await this.ruleRepo.update(rule);
      return;
    }

    // Create anomaly event
    const eventId = uuidv4();
    const anomalyEvent = AnomalyEvent.create({
      id: eventId,
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      detectionRuleId: rule.id,
      metricName: rule.metricName,
      signalType: rule.signalType,
      observedValue: currentValue,
      expectedValue: baseline.mean,
      anomalyScore: result.anomalyScore,
      zScore: result.zScore,
      sigmaLevel: result.sigmaLevel,
      severity: result.severity!,
      detectionMethod: rule.detectionMethod,
      labels: {},
      resourceAttributes: {},
      correlatedSignals: [],
      timestamp: now,
    });

    await this.eventRepo.insert(anomalyEvent.toPlainObject());

    // Correlate
    const correlatedIds = await this.correlationService.findCorrelatedEventIds(
      rule.organizationId,
      eventId,
      5,
    );
    this.logger.debug(`Anomaly ${eventId}: score=${result.anomalyScore.toFixed(3)}, sigma=${result.sigmaLevel.toFixed(2)}, correlated=${correlatedIds.length}`);

    // LLM analysis for high-score anomalies
    if (result.anomalyScore > 0.8) {
      try {
        await this.llmService.analyzeAnomaly(anomalyEvent);
      } catch {
        // Non-critical — continue
      }
    }

    rule.notifyAnomalyDetected(result.anomalyScore, result.severity!, currentValue, baseline.mean);
    rule.markEvaluated();
    await this.ruleRepo.update(rule);
  }
}
