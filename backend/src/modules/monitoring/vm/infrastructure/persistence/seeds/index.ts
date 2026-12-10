import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { v4 as uuidv4 } from "uuid";

/**
 * VM Module Seeds
 *
 * Only inserts dummy data when USE_MOCK=true.
 * In production / staging (USE_MOCK=false), virtual_machines are populated
 * exclusively by real TFO agents connecting to the backend.
 */

export class VirtualMachinesSeed extends BaseSeed {
  name = "VirtualMachinesSeed";
  moduleName = "monitoring-vm";
  order = 1;

  private dataSource!: DataSource;

  async run(dataSource: DataSource): Promise<void> {
    if (process.env.TELEMETRYFLOW_USE_MOCK !== "true") {
      this.logSkip("  ⏭️  VM seeds skipped (TELEMETRYFLOW_USE_MOCK != true). VMs are populated by real agents.");
      return;
    }

    this.dataSource = dataSource;

    this.log("🖥️  Seeding virtual machines...");

    // Get default organization (prefer TELEMETRIDATA, fall back to first org)
    let orgResult = await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' AND deleted_at IS NULL LIMIT 1`,
    );

    if (!orgResult.length) {
      orgResult = await this.dataSource.query(
        `SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at ASC LIMIT 1`,
      );
    }

    if (!orgResult.length) {
      this.log("⚠️  No organization found. Skipping VM seeds.");
      return;
    }

    const organizationId = orgResult[0].organization_id;

    // Check if virtual_machines table exists
    const tableExists = await this.dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'virtual_machines'
      )
    `);

    if (!tableExists[0].exists) {
      this.log("  ℹ️  Virtual machines table does not exist yet. Run migrations first.");
      return;
    }

    const virtualMachines = [
      // AWS EC2 Instances
      {
        id: uuidv4(),
        name: "web-server-prod-01",
        displayName: "Production Web Server 01",
        hostname: "ip-10-0-1-50.ec2.internal",
        ipAddresses: JSON.stringify(["10.0.1.50", "54.123.45.67"]),
        provider: "aws",
        instanceType: "t3.large",
        region: "us-east-1",
        zone: "us-east-1a",
        status: "running",
        osType: "linux",
        osName: "Amazon Linux",
        osVersion: "2023",
        cpuCores: 2,
        memoryGb: 8,
        diskGb: 100,
        labels: JSON.stringify({ env: "production", app: "web-frontend", team: "platform" }),
        tags: JSON.stringify({ Name: "web-server-prod-01", Environment: "production" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "web-server-prod-02",
        displayName: "Production Web Server 02",
        hostname: "ip-10-0-1-51.ec2.internal",
        ipAddresses: JSON.stringify(["10.0.1.51", "54.123.45.68"]),
        provider: "aws",
        instanceType: "t3.large",
        region: "us-east-1",
        zone: "us-east-1b",
        status: "running",
        osType: "linux",
        osName: "Amazon Linux",
        osVersion: "2023",
        cpuCores: 2,
        memoryGb: 8,
        diskGb: 100,
        labels: JSON.stringify({ env: "production", app: "web-frontend", team: "platform" }),
        tags: JSON.stringify({ Name: "web-server-prod-02", Environment: "production" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "api-server-prod-01",
        displayName: "Production API Server 01",
        hostname: "ip-10-0-2-50.ec2.internal",
        ipAddresses: JSON.stringify(["10.0.2.50"]),
        provider: "aws",
        instanceType: "m5.xlarge",
        region: "us-east-1",
        zone: "us-east-1a",
        status: "running",
        osType: "linux",
        osName: "Ubuntu",
        osVersion: "22.04 LTS",
        cpuCores: 4,
        memoryGb: 16,
        diskGb: 200,
        labels: JSON.stringify({ env: "production", app: "api-backend", team: "backend" }),
        tags: JSON.stringify({ Name: "api-server-prod-01", Environment: "production" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "db-primary-prod",
        displayName: "Production Database Primary",
        hostname: "ip-10-0-3-10.ec2.internal",
        ipAddresses: JSON.stringify(["10.0.3.10"]),
        provider: "aws",
        instanceType: "r5.2xlarge",
        region: "us-east-1",
        zone: "us-east-1a",
        status: "running",
        osType: "linux",
        osName: "Amazon Linux",
        osVersion: "2023",
        cpuCores: 8,
        memoryGb: 64,
        diskGb: 500,
        labels: JSON.stringify({ env: "production", app: "postgresql", role: "primary", team: "database" }),
        tags: JSON.stringify({ Name: "db-primary-prod", Environment: "production" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "db-replica-prod",
        displayName: "Production Database Replica",
        hostname: "ip-10-0-3-11.ec2.internal",
        ipAddresses: JSON.stringify(["10.0.3.11"]),
        provider: "aws",
        instanceType: "r5.2xlarge",
        region: "us-east-1",
        zone: "us-east-1b",
        status: "running",
        osType: "linux",
        osName: "Amazon Linux",
        osVersion: "2023",
        cpuCores: 8,
        memoryGb: 64,
        diskGb: 500,
        labels: JSON.stringify({ env: "production", app: "postgresql", role: "replica", team: "database" }),
        tags: JSON.stringify({ Name: "db-replica-prod", Environment: "production" }),
        organizationId,
      },
      // GCP Compute Instances
      {
        id: uuidv4(),
        name: "worker-prod-gcp-01",
        displayName: "Production Worker (GCP) 01",
        hostname: "worker-prod-gcp-01.us-central1-a.c.telemetryflow-prod.internal",
        ipAddresses: JSON.stringify(["10.128.0.50", "35.192.100.50"]),
        provider: "gcp",
        instanceType: "n2-standard-4",
        region: "us-central1",
        zone: "us-central1-a",
        status: "running",
        osType: "linux",
        osName: "Debian",
        osVersion: "12 (Bookworm)",
        cpuCores: 4,
        memoryGb: 16,
        diskGb: 250,
        labels: JSON.stringify({ env: "production", app: "background-worker", team: "backend" }),
        tags: JSON.stringify({ Name: "worker-prod-gcp-01" }),
        organizationId,
      },
      {
        id: uuidv4(),
        name: "cache-prod-01",
        displayName: "Production Cache Server 01",
        hostname: "cache-prod-01.us-central1-b.c.telemetryflow-prod.internal",
        ipAddresses: JSON.stringify(["10.128.1.20"]),
        provider: "gcp",
        instanceType: "n2-highmem-4",
        region: "us-central1",
        zone: "us-central1-b",
        status: "running",
        osType: "linux",
        osName: "Ubuntu",
        osVersion: "22.04 LTS",
        cpuCores: 4,
        memoryGb: 32,
        diskGb: 100,
        labels: JSON.stringify({ env: "production", app: "redis", team: "infrastructure" }),
        tags: JSON.stringify({ Name: "cache-prod-01" }),
        organizationId,
      },
      // Azure VMs
      {
        id: uuidv4(),
        name: "monitoring-azure-01",
        displayName: "Monitoring Server (Azure)",
        hostname: "monitoring-azure-01.westeurope.cloudapp.azure.com",
        ipAddresses: JSON.stringify(["10.200.0.10", "20.123.45.67"]),
        provider: "azure",
        instanceType: "Standard_D4s_v3",
        region: "westeurope",
        zone: "1",
        status: "running",
        osType: "linux",
        osName: "Ubuntu",
        osVersion: "22.04 LTS",
        cpuCores: 4,
        memoryGb: 16,
        diskGb: 200,
        labels: JSON.stringify({ env: "production", app: "prometheus-stack", team: "sre" }),
        tags: JSON.stringify({ Name: "monitoring-azure-01", Environment: "production" }),
        organizationId,
      },
      // Staging VMs
      {
        id: uuidv4(),
        name: "staging-all-in-one",
        displayName: "Staging All-in-One Server",
        hostname: "staging.internal.telemetryflow.id",
        ipAddresses: JSON.stringify(["10.10.0.100", "203.0.113.100"]),
        provider: "aws",
        instanceType: "t3.xlarge",
        region: "us-east-1",
        zone: "us-east-1a",
        status: "running",
        osType: "linux",
        osName: "Ubuntu",
        osVersion: "22.04 LTS",
        cpuCores: 4,
        memoryGb: 16,
        diskGb: 500,
        labels: JSON.stringify({ env: "staging", app: "all-in-one", team: "qa" }),
        tags: JSON.stringify({ Name: "staging-all-in-one", Environment: "staging" }),
        organizationId,
      },
      // Windows VMs
      {
        id: uuidv4(),
        name: "windows-build-01",
        displayName: "Windows Build Server 01",
        hostname: "win-build-01.corp.telemetryflow.id",
        ipAddresses: JSON.stringify(["10.50.0.100"]),
        provider: "aws",
        instanceType: "t3.2xlarge",
        region: "us-east-1",
        zone: "us-east-1a",
        status: "running",
        osType: "windows",
        osName: "Windows Server",
        osVersion: "2022 Datacenter",
        cpuCores: 8,
        memoryGb: 32,
        diskGb: 500,
        labels: JSON.stringify({ env: "production", app: "ci-runner", team: "devops" }),
        tags: JSON.stringify({ Name: "windows-build-01", Environment: "production" }),
        organizationId,
      },
      // Problematic VM for demonstration
      {
        id: uuidv4(),
        name: "legacy-app-01",
        displayName: "Legacy Application Server",
        hostname: "legacy-app.internal.telemetryflow.id",
        ipAddresses: JSON.stringify(["10.99.0.50"]),
        provider: "on-premise",
        instanceType: "custom",
        region: "datacenter-1",
        zone: null,
        status: "degraded",
        osType: "linux",
        osName: "CentOS",
        osVersion: "7.9",
        cpuCores: 4,
        memoryGb: 8,
        diskGb: 200,
        labels: JSON.stringify({ env: "production", app: "legacy-monolith", team: "legacy", deprecated: "true" }),
        tags: JSON.stringify({ Name: "legacy-app-01", Status: "needs-migration" }),
        organizationId,
      },
      // Stopped VM for demonstration
      {
        id: uuidv4(),
        name: "dev-sandbox-old",
        displayName: "Old Development Sandbox",
        hostname: "dev-sandbox-old.internal.telemetryflow.id",
        ipAddresses: JSON.stringify(["10.100.0.50"]),
        provider: "aws",
        instanceType: "t3.medium",
        region: "us-west-2",
        zone: "us-west-2a",
        status: "stopped",
        osType: "linux",
        osName: "Ubuntu",
        osVersion: "20.04 LTS",
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 50,
        labels: JSON.stringify({ env: "development", app: "sandbox", team: "dev" }),
        tags: JSON.stringify({ Name: "dev-sandbox-old", Environment: "development" }),
        organizationId,
      },
    ];

    for (const vm of virtualMachines) {
      const exists = await this.dataSource.query(
        `SELECT id FROM virtual_machines WHERE organization_id = $1 AND name = $2 AND deleted_at IS NULL`,
        [vm.organizationId, vm.name],
      );

      if (exists.length > 0) {
        this.logSkip(`  ⏭️  VM "${vm.displayName}" already exists`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO virtual_machines (
          id, name, display_name, hostname, ip_addresses, provider, instance_type,
          region, zone, status, os_type, os_name, os_version,
          cpu_cores, memory_gb, disk_gb, labels, tags,
          organization_id, last_seen, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW(), NOW(), NOW())`,
        [
          vm.id, vm.name, vm.displayName, vm.hostname, vm.ipAddresses,
          vm.provider, vm.instanceType, vm.region, vm.zone, vm.status,
          vm.osType, vm.osName, vm.osVersion, vm.cpuCores, vm.memoryGb,
          vm.diskGb, vm.labels, vm.tags, vm.organizationId,
        ],
      );

      this.logSuccess(`  ✅ Created VM: ${vm.displayName}`);
    }

    this.logSuccess("🖥️  Virtual machines seeding completed!");
  }
}

export const VMSeeds = [VirtualMachinesSeed];

export const VMSeedConfig = {
  moduleName: "monitoring-vm",
  database: "postgres" as const,
  seeds: VMSeeds,
};

export async function runVMSeeds(dataSource: DataSource): Promise<void> {
  new Logger("VMSeeds").log("\n========================================");
  new Logger("VMSeeds").log("🖥️  Running VM Seeds");
  new Logger("VMSeeds").log("========================================\n");

  for (const SeedClass of VMSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  new Logger("VMSeeds").log("\n========================================");
  new Logger("VMSeeds").log("✅ VM Seeds Complete");
  new Logger("VMSeeds").log("========================================\n");
}
