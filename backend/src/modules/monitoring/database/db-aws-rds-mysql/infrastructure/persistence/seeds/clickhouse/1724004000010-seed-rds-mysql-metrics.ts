import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseSeed } from "../../../../../../../../database/shared/BaseClickHouseSeed";

export class SeedRdsMysqlMetrics1724004000010 extends BaseClickHouseSeed {
  name = "SeedRdsMysqlMetrics1724004000010";
  moduleName = "monitoring-db-aws-rds-mysql";
  order = 1;
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Seeding RDS MySQL metrics data...");

    const hasData = await this.hasRecords(client, database, "db_rds_mysql_metrics");
    if (hasData) {
      this.logSkip("RDS MySQL metrics data already exists, skipping");
      return;
    }

    const pgIds = await this.resolvePostgresIds();
    const orgId = pgIds.organizationId;
    if (!orgId) {
      this.logError("Cannot seed RDS MySQL data — default organization not found in PostgreSQL");
      return;
    }

    const instances = [
      { id: "seed-inst-001", identifier: "tf-prod-mysql-primary" },
      { id: "seed-inst-002", identifier: "tf-prod-mysql-replica-1" },
      { id: "seed-inst-003", identifier: "tf-staging-mariadb" },
    ];

    const metricNames = [
      "CPUUtilization", "DatabaseConnections", "FreeableMemory",
      "FreeStorageSpace", "ReadIOPS", "WriteIOPS",
      "ReadLatency", "WriteLatency", "ReadThroughput", "WriteThroughput",
      "NetworkReceiveThroughput", "NetworkTransmitThroughput",
      "DiskQueueDepth", "SwapUsage",
    ];

    const records: Record<string, unknown>[] = [];
    const now = new Date();

    // Generate 7 days of hourly data for each instance
    for (const instance of instances) {
      for (let hour = 0; hour < 168; hour++) { // 7 days * 24 hours
        const timestamp = new Date(now.getTime() - hour * 60 * 60 * 1000);
        const ts = timestamp.toISOString();

        for (const metric of metricNames) {
          let value: number;
          switch (metric) {
            case "CPUUtilization":
              value = 15 + Math.random() * 40 + (instance.id.includes("staging") ? -5 : 0);
              break;
            case "DatabaseConnections":
              value = Math.floor(20 + Math.random() * 80);
              break;
            case "FreeableMemory":
              value = Math.floor(500000000 + Math.random() * 1500000000);
              break;
            case "FreeStorageSpace":
              value = Math.floor(50000000000 + Math.random() * 200000000000);
              break;
            case "ReadIOPS":
              value = Math.floor(50 + Math.random() * 500);
              break;
            case "WriteIOPS":
              value = Math.floor(20 + Math.random() * 300);
              break;
            case "ReadLatency":
              value = parseFloat((0.5 + Math.random() * 5).toFixed(3));
              break;
            case "WriteLatency":
              value = parseFloat((0.3 + Math.random() * 3).toFixed(3));
              break;
            case "ReadThroughput":
              value = Math.floor(1000000 + Math.random() * 10000000);
              break;
            case "WriteThroughput":
              value = Math.floor(500000 + Math.random() * 5000000);
              break;
            case "NetworkReceiveThroughput":
              value = Math.floor(2000000 + Math.random() * 15000000);
              break;
            case "NetworkTransmitThroughput":
              value = Math.floor(1000000 + Math.random() * 10000000);
              break;
            case "DiskQueueDepth":
              value = parseFloat((Math.random() * 10).toFixed(2));
              break;
            case "SwapUsage":
              value = Math.floor(Math.random() * 50000000);
              break;
            default:
              value = Math.random() * 100;
          }

          records.push({
            timestamp: ts,
            organization_id: orgId,
            instance_id: instance.id,
            db_instance_identifier: instance.identifier,
            metric_name: metric,
            value: Math.max(0, value),
            unit: metric.includes("Utilization") ? "Percent"
              : metric.includes("Connections") ? "Count"
              : metric.includes("Memory") || metric.includes("Storage") || metric.includes("Throughput") || metric.includes("SwapUsage") ? "Bytes"
              : metric.includes("IOPS") ? "Count/Second"
              : metric.includes("Latency") ? "Seconds"
              : metric.includes("QueueDepth") ? "Count"
              : "None",
            source: "cloudwatch",
            created_at: ts,
          });
        }
      }
    }

    const batchSize = 1000;
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      await this.insertBatch(client, database, "db_rds_mysql_metrics", batch);
    }

    this.logSuccess(`Seeded ${records.length} RDS MySQL metric records (7 days, 3 instances, hourly)`);
  }
}
