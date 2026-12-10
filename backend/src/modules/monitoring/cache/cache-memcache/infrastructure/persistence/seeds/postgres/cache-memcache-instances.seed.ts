import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class CacheMemcacheInstanceSeed extends BaseSeed {
  name = "cache-memcache-instances";
  moduleName = "monitoring-cache-memcache";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      {
        id: "a1000002-0001-0000-0000-000000000001",
        name: "memcache-production",
        type: "memcache",
        host: "memcache-prod.internal",
        port: 11211,
        status: "healthy",
        connection_config: { version: "1.6.24", maxmemory: "2gb", eviction: "LRU" },
        last_seen_at: new Date(),
        metadata: { env: "production" },
        organization_id: ORG_ID,
      },
      {
        id: "a1000002-0001-0000-0000-000000000002",
        name: "memcache-sessions",
        type: "memcache",
        host: "memcache-sessions.internal",
        port: 11211,
        status: "healthy",
        connection_config: { version: "1.6.22", maxmemory: "1gb", eviction: "LRU" },
        last_seen_at: new Date(),
        metadata: { env: "production", role: "sessions" },
        organization_id: ORG_ID,
      },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "cache_memcache_instances", inst, "id");
    }

    this.log(`Seeded ${instances.length} Memcache instances`);
  }
}
