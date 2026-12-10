import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";

/**
 * Telemetry Module Seeds
 *
 * Telemetry data (logs, metrics, traces) is stored in ClickHouse.
 * Sample telemetry data is seeded via the ClickHouse seeds in:
 * /backend/src/database/clickhouse/seeds/
 *
 * This file provides a PostgreSQL-based seed for telemetry configurations.
 */

export class TelemetrySourcesSeed extends BaseSeed {
  name = "TelemetrySourcesSeed";
  moduleName = "telemetry";
  order = 1;

  private readonly logger = new Logger(TelemetrySourcesSeed.name);
  private dataSource!: DataSource;

  async run(dataSource: DataSource): Promise<void> {
    this.dataSource = dataSource;
    this.logger.log("Seeding telemetry sources...");

    // Get default organization
    const orgResult = await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );

    if (!orgResult.length) {
      this.logger.warn(
        "No default organization found. Skipping telemetry seeds.",
      );
      return;
    }

    const organizationId = orgResult[0].organization_id;

    // Note: Telemetry sources table may not exist yet
    // This seed is prepared for when the table is created
    this.logger.log(
      `Telemetry source configurations would be seeded for org: ${organizationId}`,
    );
    this.logger.log(
      "For sample telemetry data, run ClickHouse seeds: pnpm seed:clickhouse",
    );

    this.logger.log("Telemetry seeding completed!");
  }
}

export const TelemetrySeeds = [TelemetrySourcesSeed];

const runnerLogger = new Logger("TelemetrySeedRunner");

export async function runTelemetrySeeds(dataSource: DataSource): Promise<void> {
  runnerLogger.log("========================================");
  runnerLogger.log("Running Telemetry Module Seeds");
  runnerLogger.log("========================================");

  for (const SeedClass of TelemetrySeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  runnerLogger.log("========================================");
  runnerLogger.log("Telemetry Module Seeds Complete");
  runnerLogger.log("========================================");
}
