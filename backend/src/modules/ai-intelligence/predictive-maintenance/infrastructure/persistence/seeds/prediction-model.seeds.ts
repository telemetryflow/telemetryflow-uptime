import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { PredictionModelEntity } from "../../entities/PredictionModel.entity";

export class SeedPredictionModels extends BaseSeed {
  name = "SeedPredictionModels";
  moduleName = "predictive-maintenance";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const repo = dataSource.getRepository(PredictionModelEntity);

    const orgId = "00000000-0000-0000-0000-000000000001";

    const seeds = [
      {
        name: "CPU Capacity Forecasting",
        description: "Predicts CPU exhaustion using linear regression with 2x lookback",
        resourceType: "cpu",
        algorithm: "linear-regression",
        horizons: ["1h", "6h", "24h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.9,
        holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      },
      {
        name: "Memory Pressure Prediction",
        description: "Predicts memory exhaustion with Holt-Winters exponential smoothing",
        resourceType: "memory",
        algorithm: "holt-winters",
        horizons: ["1h", "6h", "24h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.85,
        holtWintersConfig: { alpha: 0.4, beta: 0.2, gamma: 0.1 },
      },
      {
        name: "Disk Exhaustion Forecast",
        description: "Predicts disk space exhaustion — critical for DB nodes",
        resourceType: "disk",
        algorithm: "linear-regression",
        horizons: ["6h", "24h", "7d"],
        lookbackMultiplier: 3.0,
        alertThreshold: 0.9,
        holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      },
      {
        name: "Network Saturation Predictor",
        description: "Forecasts network bandwidth saturation using trend analysis",
        resourceType: "network",
        algorithm: "linear-regression",
        horizons: ["1h", "6h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.9,
        holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      },
      {
        name: "K8s Node Pressure",
        description: "Predicts Kubernetes node resource pressure and eviction risk",
        resourceType: "node",
        algorithm: "holt-winters",
        horizons: ["1h", "6h", "24h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.85,
        holtWintersConfig: { alpha: 0.35, beta: 0.15, gamma: 0.1 },
      },
      {
        name: "K8s Pod Stability Forecast",
        description: "Detects pod instability trends and forecasts OOM/crash risk",
        resourceType: "pod",
        algorithm: "holt-winters",
        horizons: ["1h", "6h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.8,
        holtWintersConfig: { alpha: 0.4, beta: 0.2, gamma: 0.15 },
      },
    ];

    for (const seed of seeds) {
      const existing = await repo.findOne({
        where: { organizationId: orgId, name: seed.name },
      });
      if (!existing) {
        await repo.save({
          ...seed,
          organizationId: orgId,
          notificationChannelIds: [],
          isEnabled: true,
          state: "initializing",
        });
      }
    }
  }
}
