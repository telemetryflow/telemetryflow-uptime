import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { v4 as uuidv4 } from "uuid";

/**
 * Monitoring Agent Module Seeds
 *
 * Only inserts dummy data when USE_MOCK=true.
 * In production / staging (USE_MOCK=false), agents are registered
 * exclusively by real TFO agents connecting to the backend.
 */

export class MonitoringAgentsSeed extends BaseSeed {
  name = "MonitoringAgentsSeed";
  moduleName = "monitoring-agent";
  order = 1;

  private dataSource!: DataSource;

  async run(dataSource: DataSource): Promise<void> {
    this.dataSource = dataSource;

    if (process.env.USE_MOCK !== "true") {
      this.logSkip("🖥️  Agent seeds skipped (USE_MOCK is not true).");
      return;
    }

    this.log("🖥️  Seeding monitoring agents (mock mode)...");

    // Get default organization
    const orgResult = await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );

    if (!orgResult.length) {
      this.log("⚠️  No default organization found. Skipping monitoring seeds.");
      return;
    }

    const organizationId = orgResult[0].organization_id;

    // Check if agents table exists
    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'agents'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("  ℹ️  Monitoring agents table does not exist yet. Run migrations first.");
      return;
    }

    const agents = [
      {
        id: uuidv4(),
        name: "Production Server 1",
        type: "tfo-agent",
        hostname: "prod-server-01.telemetryflow.id",
        ip_address: "10.0.1.10",
        version: "1.7.0",
        status: "healthy",
        config: JSON.stringify({ scrape_interval: "15s", metrics_path: "/metrics" }),
        labels: JSON.stringify({
          env: "production",
          "cloud.provider": "aws",
          "cloud.region": "ap-southeast-3",
          datacenter: "jkt-1",
        }),
        organization_id: organizationId,
      },
      {
        id: uuidv4(),
        name: "Production Server 2",
        type: "tfo-agent",
        hostname: "prod-server-02.telemetryflow.id",
        ip_address: "10.0.1.11",
        version: "1.7.0",
        status: "healthy",
        config: JSON.stringify({ scrape_interval: "15s", metrics_path: "/metrics" }),
        labels: JSON.stringify({
          env: "production",
          "cloud.provider": "aws",
          "cloud.region": "ap-southeast-3",
          datacenter: "jkt-1",
        }),
        organization_id: organizationId,
      },
      {
        id: uuidv4(),
        name: "Staging Server",
        type: "tfo-agent",
        hostname: "staging-server-01.telemetryflow.id",
        ip_address: "10.0.2.10",
        version: "1.7.0",
        status: "healthy",
        config: JSON.stringify({ scrape_interval: "30s", metrics_path: "/metrics" }),
        labels: JSON.stringify({
          env: "staging",
          "cloud.provider": "aws",
          "cloud.region": "ap-southeast-3",
          datacenter: "sgp-1",
        }),
        organization_id: organizationId,
      },
      {
        id: uuidv4(),
        name: "OTEL Collector - Production",
        type: "otel-collector",
        hostname: "otel-collector-prod.telemetryflow.id",
        ip_address: "10.0.1.100",
        version: "0.92.0",
        status: "healthy",
        config: JSON.stringify({
          receivers: ["otlp"],
          processors: ["batch", "memory_limiter"],
          exporters: ["prometheus", "loki", "tempo"],
        }),
        labels: JSON.stringify({
          env: "production",
          type: "collector",
          "cloud.provider": "aws",
          "cloud.region": "ap-southeast-3",
          datacenter: "jkt-1",
        }),
        organization_id: organizationId,
      },
    ];

    for (const agent of agents) {
      const exists = await this.dataSource.query(
        `SELECT id FROM agents WHERE organization_id = $1 AND host = $2`,
        [agent.organization_id, agent.hostname],
      );

      if (exists.length > 0) {
        this.logSkip(`  ⏭️  Agent "${agent.name}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO agents (
          id, name, type, host, version, status,
          config, labels, organization_id, last_heartbeat, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW(), NOW())`,
        [
          agent.id, agent.name, agent.type, agent.hostname,
          agent.version, agent.status, agent.config,
          agent.labels, agent.organization_id,
        ],
      );

      this.logSuccess(`  ✅ Created agent: ${agent.name}`);
    }

    this.logSuccess("🖥️  Monitoring agents seeding completed!");
  }
}

export const AgentSeeds = [MonitoringAgentsSeed];

export const AgentSeedConfig = {
  moduleName: "monitoring-agent",
  database: "postgres" as const,
  seeds: AgentSeeds,
};

export async function runMonitoringAgentSeeds(
  dataSource: DataSource,
): Promise<void> {
  new Logger("AgentSeeds").log("\n========================================");
  new Logger("AgentSeeds").log("🖥️  Running Monitoring Agent Seeds");
  new Logger("AgentSeeds").log("========================================\n");

  for (const SeedClass of AgentSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  new Logger("AgentSeeds").log("\n========================================");
  new Logger("AgentSeeds").log("✅ Monitoring Agent Seeds Complete");
  new Logger("AgentSeeds").log("========================================\n");
}
