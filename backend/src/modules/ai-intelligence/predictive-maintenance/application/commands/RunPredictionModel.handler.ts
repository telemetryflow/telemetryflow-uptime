import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { RunPredictionModelCommand } from "./RunPredictionModel.command";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import { PREDICTION_REPOSITORY } from "../../domain/repositories/IPredictionRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionRepository } from "../../domain/repositories/IPredictionRepository";
import { TrendForecastingService } from "../services/TrendForecasting.service";
import { HealthScoringService } from "../services/HealthScoring.service";
import { AIClickHouseQueryService } from "../../../shared/services/AIClickHouseQuery.service";
import { HORIZON_MS } from "../../domain/value-objects/PredictionHorizon";
import type { PredictionHorizon } from "../../domain/value-objects/PredictionHorizon";

@CommandHandler(RunPredictionModelCommand)
export class RunPredictionModelHandler implements ICommandHandler<RunPredictionModelCommand> {
  private readonly logger = new Logger(RunPredictionModelHandler.name);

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

  async execute(command: RunPredictionModelCommand) {
    const model = await this.modelRepo.findById(command.id, command.organizationId);
    if (!model) throw new NotFoundException(`PredictionModel ${command.id} not found`);

    const maxHorizonMs = Math.max(...model.horizons.map((h) => HORIZON_MS[h as PredictionHorizon] ?? 3_600_000));
    const lookbackMs = maxHorizonMs * model.lookbackMultiplier;
    const from = new Date(Date.now() - lookbackMs);
    const to = new Date();

    try {
      const metricData = await this.chQuery.queryMetricTimeSeries(
        command.organizationId,
        model.resourceType,
        from,
        to,
      );

      if (metricData.length < 10) {
        this.logger.warn(`Insufficient data for model ${model.id}: ${metricData.length} points`);
        model.markError(`Insufficient data: ${metricData.length} points (minimum 10 required)`);
        await this.modelRepo.update(model);
        return { skipped: true, reason: "insufficient_data" };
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
          organizationId: command.organizationId,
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

      return { evaluated: true, predictions: predictions.length };
    } catch (error) {
      model.markError(error instanceof Error ? error.message : String(error));
      await this.modelRepo.update(model);
      throw error;
    }
  }
}
