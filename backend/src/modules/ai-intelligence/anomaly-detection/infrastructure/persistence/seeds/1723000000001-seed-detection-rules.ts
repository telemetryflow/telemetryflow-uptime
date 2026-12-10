import { randomUUID } from "crypto";
import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../../database/shared/BaseSeed";
import { DetectionRuleEntity } from "../../entities/DetectionRule.entity";

/**
 * Seed default detection rules for anomaly detection
 * Migration range: 1723* (AI Intelligence module)
 *
 * Provides 8 pre-built rules covering common infrastructure signals.
 * Rules are seeded in INITIALIZING state; the BaselineRefresh scheduler
 * will compute baselines when it first runs.
 */
export class SeedDetectionRules extends BaseSeed {
  name = "SeedDetectionRules";
  moduleName = "ai-intelligence";
  order = 1723000000001;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    const ruleRepo = dataSource.getRepository(DetectionRuleEntity);

    this.log("Seeding default detection rules...");

    const org = await this.findRecord<{ organization_id: string }>(
      dataSource,
      "organizations",
      { code: "TELEMETRIDATA" },
    );
    if (!org) {
      this.logError(
        "Default organization (TELEMETRIDATA) not found. Run OrganizationsSeed first.",
      );
      return;
    }
    const organizationId = org.organization_id;

    const rules: Partial<DetectionRuleEntity>[] = [
      {
        id: randomUUID(),
        organizationId,
        name: "CPU Usage Spike",
        metricName: "system.cpu.utilization",
        signalType: "metric",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3.0,
        criticalSigma: 5.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Memory Pressure",
        metricName: "system.memory.utilization",
        signalType: "metric",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3.0,
        criticalSigma: 5.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Disk I/O Anomaly",
        metricName: "system.disk.io",
        signalType: "metric",
        detectionMethod: "iqr",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.5,
        criticalSigma: 4.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "HTTP Latency Spike",
        metricName: "http.server.duration",
        signalType: "metric",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.0,
        criticalSigma: 4.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "HTTP Error Rate",
        metricName: "http.server.error_rate",
        signalType: "metric",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3.0,
        criticalSigma: 5.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Log Error Volume",
        metricName: "log.error.count",
        signalType: "log",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.5,
        criticalSigma: 4.5,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Pod Restart Anomaly",
        metricName: "k8s.pod.restarts",
        signalType: "metric",
        detectionMethod: "iqr",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.0,
        criticalSigma: 3.5,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Network Traffic Anomaly",
        metricName: "system.network.io",
        signalType: "metric",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3.0,
        criticalSigma: 5.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: false,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "Log Error Rate Spike",
        metricName: "error-rate",
        signalType: "log",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.5,
        criticalSigma: 4.5,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
      {
        id: randomUUID(),
        organizationId,
        name: "HTTP 5xx Spike",
        metricName: "http-error-rate",
        signalType: "log",
        detectionMethod: "z-score",
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.0,
        criticalSigma: 4.0,
        minDataPoints: 30,
        stddevFloor: 0.001,
        state: "initializing",
        baselineStatus: "pending",
        createAlertOnAnomaly: true,
      },
    ];

    for (const rule of rules) {
      const exists = await ruleRepo.findOne({
        where: { organizationId, name: rule.name },
      });
      if (!exists) {
        await ruleRepo.save(ruleRepo.create(rule));
        this.log(`  Created detection rule: ${rule.name}`);
      } else {
        this.log(`  Skipping existing rule: ${rule.name}`);
      }
    }

    this.log("Detection rules seeded successfully.");
  }
}
