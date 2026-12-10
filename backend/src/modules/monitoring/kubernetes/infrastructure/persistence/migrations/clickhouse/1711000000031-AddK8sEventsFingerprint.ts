import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Adds `fingerprint` to kubernetes_events so identical recurring events (same
 * cluster/namespace/reason/involved resource) share a stable dedupe/correlation
 * key — the platform Fingerprint standard (Wave 2). Lets K8s events correlate to
 * alerts/incidents/RCA. Non-key String column on MergeTree; back-filled empty.
 */
export class AddK8sEventsFingerprint1711000000031 extends BaseClickHouseMigration {
  name = "AddK8sEventsFingerprint1711000000031";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `ALTER TABLE ${database}.kubernetes_events
                ADD COLUMN IF NOT EXISTS fingerprint String DEFAULT ''`,
    });
    this.log("kubernetes_events: added fingerprint column");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `ALTER TABLE ${database}.kubernetes_events DROP COLUMN IF EXISTS fingerprint`,
    });
  }
}
