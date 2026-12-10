import { Module } from "@nestjs/common";
import { AnomalyDetectionModule } from "./anomaly-detection/anomaly-detection.module";
import { CorrectiveMaintenanceModule } from "./corrective-maintenance/corrective-maintenance.module";
import { CostOptimizationModule } from "./cost-optimization/cost-optimization.module";
import { PredictiveMaintenanceModule } from "./predictive-maintenance/predictive-maintenance.module";

@Module({
  imports: [
    AnomalyDetectionModule,
    CorrectiveMaintenanceModule,
    CostOptimizationModule,
    PredictiveMaintenanceModule,
  ],
  exports: [
    AnomalyDetectionModule,
    CorrectiveMaintenanceModule,
    CostOptimizationModule,
    PredictiveMaintenanceModule,
  ],
})
export class AIIntelligenceModule {}
