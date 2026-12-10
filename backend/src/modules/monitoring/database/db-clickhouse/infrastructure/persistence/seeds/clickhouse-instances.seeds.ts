import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

/**
 * ClickHouseInstanceSeed — env-driven SELF-MONITORING ClickHouse instance.
 *
 * Registers the platform's OWN ClickHouse (from CLICKHOUSE_* env vars) as a
 * monitored instance so QAN (system.query_log) + DB Inventory have a real
 * target on first setup.
 */
export class ClickHouseInstanceSeed extends BaseSeed {
  name = "clickhouse-instances";
  moduleName = "monitoring-db-clickhouse";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const orgId = await resolveSeedOrgId(dataSource);

    const host = process.env.CLICKHOUSE_HOST || "localhost";
    const port = Number(
      process.env.CLICKHOUSE_HTTP_PORT || process.env.CLICKHOUSE_PORT || 8123,
    );
    const database = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const user = process.env.CLICKHOUSE_USER || "default";

    const instance = {
      id: "c1000000-0000-0000-0000-000000000001", // deterministic — QAN config references it
      name: "clickhouse-self",
      display_name: `ClickHouse (${host}) — platform self-monitoring`,
      type: "clickhouse",
      host,
      port,
      database_name: database,
      version: "24.12",
      provider: "self-hosted",
      environment: "production",
      status: "online",
      connection_config: {
        host,
        port,
        database,
        user,
        protocol: "http",
      },
      collection_config: {
        collectionIntervalSeconds: 30,
        queryAnalyticsEnabled: true,
        schemaMonitoringEnabled: true,
        includeDatabases: [],
        excludeDatabases: [],
      },
      tags: [
        { key: "environment", value: "production" },
        { key: "qan", value: "enabled" },
        { key: "self-monitoring", value: "true" },
      ],
    };

    // Reconcile any LEGACY row that occupies this instance's natural key under a
    // DIFFERENT id (e.g. seeded before self-monitoring adopted a deterministic id)
    // so the deterministic id owns the row — the natural-key upsert below would
    // otherwise UPDATE the stale row in place, leaving c1000000-…0001 (referenced
    // by QAN config) non-existent.
    await dataSource.query(
      `DELETE FROM database_instances
        WHERE organization_id = $1 AND host = $2 AND port = $3
          AND database_name = $4 AND type = $5 AND id <> $6`,
      [
        orgId,
        instance.host,
        instance.port,
        instance.database_name,
        instance.type,
        instance.id,
      ],
    );

    // ON CONFLICT targets the business unique key (org, host, port, db, type)
    // so a pre-existing row for the same ClickHouse server is updated in place.
    const inserted = await dataSource.query(
      `INSERT INTO database_instances (
         id, name, display_name, type, host, port, database_name, version,
         provider, environment, status, connection_config, collection_config,
         tags, organization_id, last_seen_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15,now()
       )
       ON CONFLICT (organization_id, host, port, database_name, type) DO UPDATE SET
         name = EXCLUDED.name,
         display_name = EXCLUDED.display_name,
         connection_config = EXCLUDED.connection_config,
         collection_config = EXCLUDED.collection_config,
         tags = EXCLUDED.tags,
         status = EXCLUDED.status,
         last_seen_at = now()
       RETURNING id`,
      [
        instance.id, instance.name, instance.display_name, instance.type,
        instance.host, instance.port, instance.database_name, instance.version,
        instance.provider, instance.environment, instance.status,
        JSON.stringify(instance.connection_config),
        JSON.stringify(instance.collection_config),
        JSON.stringify(instance.tags),
        orgId,
      ],
    );

    this.log(
      inserted.length > 0
        ? `Seeded self-monitoring ClickHouse instance (${host}:${port}/${database}) — QAN enabled`
        : `Self-monitoring ClickHouse instance already present (${host}:${port})`,
    );
  }
}
