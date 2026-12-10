import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { EventBus } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import { PREDICTION_REPOSITORY } from "../../domain/repositories/IPredictionRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionRepository } from "../../domain/repositories/IPredictionRepository";
import { TrendForecastingService } from "../../application/services/TrendForecasting.service";
import { HealthScoringService } from "../../application/services/HealthScoring.service";
import { AIClickHouseQueryService } from "../../../shared/services/AIClickHouseQuery.service";
import { HORIZON_MS } from "../../domain/value-objects/PredictionHorizon";
import type { PredictionHorizon } from "../../domain/value-objects/PredictionHorizon";

@Injectable()
export class PredictionEvaluationScheduler {
  private readonly logger = new Logger(PredictionEvaluationScheduler.name);
  private readonly BATCH_SIZE = 10;

  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
    @Inject(PREDICTION_REPOSITORY)
    private readonly predictionRepo: IPredictionRepository,
    private readonly trendForecasting: TrendForecastingService,
    private readonly healthScoring: HealthScoringService,
    private readonly chQuery: AIClickHouseQueryService,
    private readonly eventBus: EventBus,
  ) {}

  @Cron(CronExpression.EVERY_30_MINUTES)
  async evaluate(): Promise<void> {
    const allModels = await this.modelRepo.findEnabled();
    if (!allModels.length) return;

    const orgMap = new Map<string, typeof allModels>();
    for (const model of allModels) {
      const list = orgMap.get(model.organizationId) ?? [];
      list.push(model);
      orgMap.set(model.organizationId, list);
    }

    for (const [orgId, models] of orgMap) {
      for (let i = 0; i < models.length; i += this.BATCH_SIZE) {
        const batch = models.slice(i, i + this.BATCH_SIZE);
        await Promise.all(batch.map((model) => this.evaluateModel(orgId, model.id)));
      }
    }
  }

  private async evaluateModel(organizationId: string, modelId: string): Promise<void> {
    const model = await this.modelRepo.findById(modelId, organizationId);
    if (!model) return;

    const maxHorizonMs = Math.max(...model.horizons.map((h) => HORIZON_MS[h as PredictionHorizon] ?? 3_600_000));
    const lookbackMs = maxHorizonMs * model.lookbackMultiplier;
    const from = new Date(Date.now() - lookbackMs);
    const to = new Date();

    try {
      const metricData = await this.chQuery.queryMetricTimeSeries(
        organizationId,
        model.resourceType,
        from,
        to,
      );

      if (metricData.length < 10) {
        this.logger.warn(`[${modelId}] Insufficient data: ${metricData.length} points`);
        return;
      }

      const forecasts = this.trendForecasting.forecastAllHorizons(
        metricData,
        model.horizons as PredictionHorizon[],
        model.resourceType,
        model.algorithm,
        model.holtWintersConfig,
      );

      const predictions = [];
      for (const [horizon, forecast] of forecasts) {
        const { score, status } = this.healthScoring.computeFromFailureProbability(forecast.failureProbability);
        predictions.push({
          organizationId,
          predictionModelId: model.id,
          resourceType: model.resourceType,
          resourceIdentifier: model.name,
          algorithm: model.algorithm,
          horizon,
          predictedValue: forecast.predictedValue,
          failureProbability: forecast.failureProbability,
          timeToFailureSeconds: forecast.timeToFailure,
          confidenceUpper: forecast.confidenceBounds.upper,
          confidenceLower: forecast.confidenceBounds.lower,
          rSquared: forecast.rSquared,
          healthScore: score,
          healthStatus: status,
          timestamp: new Date(),
        });

        if (forecast.failureProbability > model.alertThreshold) {
          model.notifyHighRisk(
            model.name,
            horizon,
            forecast.failureProbability,
            score,
            status,
            forecast.timeToFailure,
          );
        }
      }

      await this.predictionRepo.insertBatch(predictions);
      model.markEvaluated();
      await this.modelRepo.update(model);

      for (const event of model.getUncommittedEvents()) {
        this.eventBus.publish(event);
      }
      model.commit();
    } catch (error) {
      this.logger.error(`[${modelId}] Evaluation failed: ${error instanceof Error ? error.message : String(error)}`);
      model.markError(error instanceof Error ? error.message : String(error));
      await this.modelRepo.update(model);
    }
  }
}
