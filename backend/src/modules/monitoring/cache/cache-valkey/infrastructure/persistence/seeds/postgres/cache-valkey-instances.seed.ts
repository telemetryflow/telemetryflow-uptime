import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

/**
 * CacheValkeyInstanceSeed — env-driven REAL Valkey instances.
 *
 * The platform runs TWO Valkey services (both from .env):
 *   1. cache-valkey   (VALKEY_HOST/PORT)          — L2 cache, allkeys-lru
 *   2. queue-valkey   (BULLMQ_VALKEY_HOST/PORT)   — BullMQ backend, noeviction
 *
 * Metric data is collected by TFO-Agent via these registered instances.
 */
export class CacheValkeyInstanceSeed extends BaseSeed {
  name = "cache-valkey-instances";
  moduleName = "monitoring-cache-valkey";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const cacheHost = process.env.VALKEY_HOST || "localhost";
    const cachePort = Number(process.env.VALKEY_PORT || 6379);
    const queueHost = process.env.BULLMQ_VALKEY_HOST || cacheHost;
    const queuePort = Number(process.env.BULLMQ_VALKEY_PORT || 6381);
    const queueDb = Number(process.env.BULLMQ_VALKEY_DB || 1);

    const instances = [
      {
        id: "a1000003-0001-0000-0000-000000000001",
        name: "valkey-cache",
        type: "valkey",
        host: cacheHost,
        port: cachePort,
        status: "healthy",
        connection_config: {
          mode: "standalone",
          version: "8.x",
          maxmemory: process.env.VALKEY_MAX_MEMORY || "512mb",
          eviction_policy: "allkeys-lru",
          role: "cache-l2",
        },
        last_seen_at: new Date(),
        metadata: { env: "production", role: "cache" },
        organization_id: ORG_ID,
      },
      {
        id: "a1000003-0001-0000-0000-000000000002",
        name: "valkey-queue",
        type: "valkey",
        host: queueHost,
        port: queuePort,
        status: "healthy",
        connection_config: {
          mode: "standalone",
          version: "8.x",
          eviction_policy: "noeviction",
          db: queueDb,
          role: "bullmq-backend",
        },
        last_seen_at: new Date(),
        metadata: { env: "production", role: "queue" },
        organization_id: ORG_ID,
      },
    ];

    for (const inst of instances) {
      // Upsert so re-running seeds after env changes updates host/port
      await dataSource.query(
        `INSERT INTO cache_valkey_instances (
           id, name, type, host, port, status, connection_config, last_seen_at,
           metadata, organization_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,now(),$8::jsonb,$9)
         ON CONFLICT (id) DO UPDATE SET
           host = EXCLUDED.host,
           port = EXCLUDED.port,
           connection_config = EXCLUDED.connection_config,
           last_seen_at = now()`,
        [
          inst.id, inst.name, inst.type, inst.host, inst.port, inst.status,
          JSON.stringify(inst.connection_config),
          JSON.stringify(inst.metadata),
          inst.organization_id,
        ],
      );
    }

    this.log(`Seeded ${instances.length} Valkey instances (cache:${cacheHost}:${cachePort}, queue:${queueHost}:${queuePort})`);
  }
}
