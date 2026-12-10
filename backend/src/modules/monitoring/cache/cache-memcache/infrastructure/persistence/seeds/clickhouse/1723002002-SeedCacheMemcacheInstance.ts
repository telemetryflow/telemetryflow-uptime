import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1000002-0001-0000-0000-000000000001';
const HOST = 'memcache-primary.local';

const METRIC_NAMES = [
  'db.memcache.current_connections',
  'db.memcache.total_connections',
  'db.memcache.get_commands',
  'db.memcache.set_commands',
  'db.memcache.hit_ratio',
  'db.memcache.used_bytes',
  'db.memcache.evictions',
  'db.memcache.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.memcache.current_connections')
    return Math.round(20 + hourFactor * 80 + Math.random() * 5);
  if (metricName === 'db.memcache.total_connections')
    return Math.round(1000 + hourFactor * 5000 + Math.random() * 100);
  if (metricName === 'db.memcache.get_commands')
    return Math.round(300 + hourFactor * 2700 + Math.random() * 150);
  if (metricName === 'db.memcache.set_commands')
    return Math.round(80 + hourFactor * 720 + Math.random() * 40);
  if (metricName === 'db.memcache.hit_ratio')
    return Math.round((82 + hourFactor * 14 + Math.random() * 2) * 100) / 100;
  if (metricName === 'db.memcache.used_bytes')
    return Math.round(30_000_000 + hourFactor * 60_000_000 + Math.random() * 3_000_000);
  if (metricName === 'db.memcache.evictions')
    return Math.random() > 0.85 ? Math.round(Math.random() * 15) : 0;
  if (metricName === 'db.memcache.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class CacheMemcacheClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'CacheMemcacheMetricsSeed';
  moduleName = 'monitoring-cache-memcache';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding Memcache cache metrics...');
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
            labels: JSON.stringify({ node: 'primary' }),
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_memcache_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for Memcache instance`);
  }
}
