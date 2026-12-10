import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";

/**
 * Service Map Seed: Service Library
 * Pre-registers known TelemetryFlow services with metadata (language, framework, owner).
 * These catalog entries enrich trace-discovered services with proper metadata.
 *
 * Note: service_map_services.type is enum — valid values:
 *   api, database, cache, queue, external, frontend, backend, microservice
 */
export class SeedServiceLibrary1720000000010 {
  name = "SeedServiceLibrary1720000000010";
  moduleName = "monitoring-service-map";
  private readonly logger = new Logger(SeedServiceLibrary1720000000010.name);

  public async run(dataSource: DataSource): Promise<void> {
    // Resolve the default organization
    const orgs = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
    );
    if (!orgs.length) {
      this.logger.warn("No organization found — skipping service library seed");
      return;
    }
    const orgId = orgs[0].organization_id;

    const services = [
      {
        name: "telemetryflow-platform",
        type: "backend",
        description: "TelemetryFlow observability platform — NestJS monolith (CQRS/DDD) providing REST APIs for IAM, telemetry, monitoring, alerting, and dashboards",
        namespace: "telemetryflow",
        environment: "production",
        tags: ["platform", "backend", "critical"],
        metadata: {
          displayName: "TelemetryFlow Platform",
          language: "Javascript",
          framework: "NestJS",
          owner: "TelemetryFlow",
          repository: "telemetryflow-platform-monolith",
        },
      },
      {
        name: "telemetryflow-sdk",
        type: "api",
        description: "TelemetryFlow SDK — Go-based telemetry SDK with Echo HTTP framework for agent communication and data collection APIs",
        namespace: "telemetryflow",
        environment: "production",
        tags: ["sdk", "api", "go"],
        metadata: {
          displayName: "TelemetryFlow SDK",
          language: "go",
          framework: "Echo",
          owner: "TelemetryFlow",
          repository: "telemetryflow-sdk",
        },
      },
      {
        name: "telemetryflow-agent",
        type: "microservice",
        description: "TelemetryFlow Agent — Go-based lightweight agent deployed on infrastructure nodes for collecting metrics, logs, and traces using DDD architecture",
        namespace: "telemetryflow",
        environment: "production",
        tags: ["agent", "collector", "go", "ddd"],
        metadata: {
          displayName: "TelemetryFlow Agent",
          language: "go",
          framework: "Domain Driven Design (DDD)",
          owner: "TelemetryFlow",
          repository: "telemetryflow-agent",
        },
      },
      {
        name: "telemetryflow-collector",
        type: "microservice",
        description: "TelemetryFlow Collector — Go-based OTLP-compatible collector that receives, processes, and forwards telemetry data using DDD architecture",
        namespace: "telemetryflow",
        environment: "production",
        tags: ["collector", "otlp", "go", "ddd"],
        metadata: {
          displayName: "TelemetryFlow Collector",
          language: "go",
          framework: "Domain Driven Design (DDD)",
          owner: "TelemetryFlow",
          repository: "telemetryflow-collector",
        },
      },
      {
        name: "telemetryflow-viz",
        type: "frontend",
        description: "TelemetryFlow Viz — Vue 3 frontend application (Composition API, TypeScript, Naive UI) for observability dashboards and monitoring visualization",
        namespace: "telemetryflow",
        environment: "production",
        tags: ["frontend", "vue", "dashboard"],
        metadata: {
          displayName: "TelemetryFlow Viz",
          language: "Javascript",
          framework: "NestJS",
          owner: "TelemetryFlow",
          repository: "telemetryflow-viz",
        },
      },
    ];

    for (const svc of services) {
      await dataSource.query(
        `INSERT INTO service_map_services
           (name, type, status, description, namespace, environment, tags, metadata, organization_id)
         VALUES ($1, $2, 'unknown', $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING`,
        [
          svc.name,
          svc.type,
          svc.description,
          svc.namespace,
          svc.environment,
          JSON.stringify(svc.tags),
          JSON.stringify(svc.metadata),
          orgId,
        ],
      );
    }

    this.logger.log(`Service library: ${services.length} services registered for org ${orgId}`);
  }
}
