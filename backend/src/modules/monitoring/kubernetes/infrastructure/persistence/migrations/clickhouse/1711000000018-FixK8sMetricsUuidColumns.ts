import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Change organization_id / workspace_id / tenant_id from UUID to String
 * so that empty / missing values (common when workspaceId or tenantId is not
 * set on the API key) do not cause a ClickHouse parse error.
 *
 * The core `metrics` table already uses String for these columns; this brings
 * kubernetes_metrics in line with that convention.
 */
export class FixK8sMetricsUuidColumns1711000000018 extends BaseClickHouseMigration {
  name = "FixK8sMetricsUuidColumns1711000000018";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Altering kubernetes_metrics: UUID → String for org/workspace/tenant columns...");

    // ClickHouse allows MODIFY COLUMN on MergeTree tables.
    // UUID → String is a safe widening conversion; existing UUID values are
    // re-serialised as their canonical 8-4-4-4-12 string representation.
    for (const col of [
      "organization_id String",
      "workspace_id String DEFAULT ''",
      "tenant_id String DEFAULT ''",
    ]) {
      await client.command({
        query: `ALTER TABLE ${database}.kubernetes_metrics MODIFY COLUMN ${col}`,
      });
    }

    this.log("kubernetes_metrics UUID columns converted to String");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting kubernetes_metrics String → UUID columns...");

    for (const col of [
      "organization_id UUID",
      "workspace_id UUID",
      "tenant_id UUID",
    ]) {
      await client.command({
        query: `ALTER TABLE ${database}.kubernetes_metrics MODIFY COLUMN ${col}`,
      });
    }

    this.log("kubernetes_metrics columns reverted to UUID");
  }
}
