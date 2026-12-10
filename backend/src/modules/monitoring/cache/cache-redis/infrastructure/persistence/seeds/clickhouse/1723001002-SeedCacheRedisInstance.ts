import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1000001-0001-0000-0000-000000000001';
const HOST = 'redis-primary.local';

const METRIC_NAMES = [
  'db.redis.connected_clients',
  'db.redis.used_memory_bytes',
  'db.redis.used_memory_rss_bytes',
  'db.redis.memory_fragmentation_ratio',
  'db.redis.ops_per_sec',
  'db.redis.hit_ratio',
  'db.redis.evicted_keys_total',
  'db.redis.expired_keys_total',
  'db.redis.keyspace_hits',
  'db.redis.keyspace_misses',
  'db.redis.total_commands_processed',
  'db.redis.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.redis.connected_clients')
    return Math.round(40 + hourFactor * 120 + Math.random() * 10);
  if (metricName === 'db.redis.used_memory_bytes')
    return Math.round(50_000_000 + hourFactor * 80_000_000 + Math.random() * 5_000_000);
  if (metricName === 'db.redis.used_memory_rss_bytes')
    return Math.round(70_000_000 + hourFactor * 90_000_000 + Math.random() * 8_000_000);
  if (metricName === 'db.redis.memory_fragmentation_ratio')
    return Math.round((1 + hourFactor * 0.4 + Math.random() * 0.1) * 100) / 100;
  if (metricName === 'db.redis.ops_per_sec')
    return Math.round(500 + hourFactor * 3500 + Math.random() * 200);
  if (metricName === 'db.redis.hit_ratio')
    return Math.round((85 + hourFactor * 12 + Math.random() * 2) * 100) / 100;
  if (metricName === 'db.redis.evicted_keys_total')
    return Math.random() > 0.9 ? Math.round(Math.random() * 20) : 0;
  if (metricName === 'db.redis.expired_keys_total')
    return Math.round(10 + hourFactor * 90 + Math.random() * 10);
  if (metricName === 'db.redis.keyspace_hits')
    return Math.round(1000 + hourFactor * 9000 + Math.random() * 500);
  if (metricName === 'db.redis.keyspace_misses')
    return Math.round(50 + hourFactor * 300 + Math.random() * 50);
  if (metricName === 'db.redis.total_commands_processed')
    return Math.round(2000 + hourFactor * 18000 + Math.random() * 800);
  if (metricName === 'db.redis.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class CacheRedisClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'CacheRedisMetricsSeed';
  moduleName = 'monitoring-cache-redis';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding Redis cache metrics...');
    const ORG_ID = resolveSeedOrgIdSync();
    const now = new Date();
    const rows: any[] = [];

    const toChTs = (d: Date) =>
      d.toISOString().replace('T', ' ').replace('Z', '');

    // Generate 7 days of hourly data
    for (let day = 6; day >= 0; day--) {
      for (let hour = 0; hour < 24; hour++) {
        const timestamp = new Date(
          now.getTime() - day * 86400000 - (23 - hour) * 3600000,
        );
        const tsStr = toChTs(timestamp);

        for (const metricName of METRIC_NAMES) {
          rows.push({
            timestamp: tsStr,
            tenant_id: TENANT_ID,
            organization_id: ORG_ID,
            workspace_id: WORKSPACE_ID,
            instance_id: INSTANCE_ID,
            host: HOST,
            metric_name: metricName,
            value: generateMetricValue(metricName, hour),
            labels: JSON.stringify({ node: 'primary', role: 'master' }),
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_redis_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for Redis instance`);
  }
}
