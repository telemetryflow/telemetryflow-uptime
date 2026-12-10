import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class CacheRedisInstanceSeed extends BaseSeed {
  name = "cache-redis-instances";
  moduleName = "monitoring-cache-redis";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      {
        id: "a1000001-0001-0000-0000-000000000001",
        name: "tfo-platform-redis",
        type: "redis",
        host: process.env.REDIS_HOST || "redis",
        port: parseInt(process.env.REDIS_PORT || "6379"),
        status: "healthy",
        connection_config: {
          mode: "standalone",
          version: "7.x",
          maxmemory: process.env.REDIS_MAX_MEMORY || "512mb",
          eviction_policy: "allkeys-lru",
          appendonly: true,
          appendfsync: "everysec",
        },
        last_seen_at: new Date(),
        metadata: { env: "production", role: "platform-cache", db_cache: 0, db_queue: 1 },
        organization_id: ORG_ID,
      },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(
        dataSource,
        "cache_redis_instances",
        inst,
        "id",
      );
    }

    this.log(`Seeded ${instances.length} Redis cache instance (real)`);
  }
}
