import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1010000-0001-0000-0000-000000000001';

const METRIC_NAMES = [
  'db.nats.connections',
  'db.nats.total_connections',
  'db.nats.active_accounts',
  'db.nats.subscriptions',
  'db.nats.msgs_in_per_sec',
  'db.nats.bytes_in_per_sec',
  'db.nats.bytes_out_per_sec',
  'db.nats.slow_consumers',
  'db.nats.routes',
  'db.nats.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.nats.connections')
    return Math.round(50 + hourFactor * 200 + Math.random() * 15);
  if (metricName === 'db.nats.total_connections')
    return Math.round(1000 + hourFactor * 5000 + Math.random() * 200);
  if (metricName === 'db.nats.active_accounts')
    return Math.round(5 + hourFactor * 40 + Math.random() * 3);
  if (metricName === 'db.nats.subscriptions')
    return Math.round(100 + hourFactor * 900 + Math.random() * 50);
  if (metricName === 'db.nats.msgs_in_per_sec')
    return Math.round(1000 + hourFactor * 15000 + Math.random() * 400);
  if (metricName === 'db.nats.bytes_in_per_sec')
    return Math.round(300_000 + hourFactor * 4_000_000 + Math.random() * 80_000);
  if (metricName === 'db.nats.bytes_out_per_sec')
    return Math.round(500_000 + hourFactor * 5_500_000 + Math.random() * 120_000);
  if (metricName === 'db.nats.slow_consumers')
    return Math.random() > 0.85 ? Math.round(Math.random() * 5) : 0;
  if (metricName === 'db.nats.routes')
    return Math.round(2 + Math.random() > 0.1 ? 3 : 2);
  if (metricName === 'db.nats.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class NatsCoreClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'NatsCoreMetricsSeed';
  moduleName = 'monitoring-queue-nats-core';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding NATS core metrics...');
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
            metric_name: metricName,
            value: generateMetricValue(metricName, hour),
            labels: { server: 'nats-1', role: 'core', host: 'nats-core-1.local' },
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_nats_core_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for NATS Core instance`);
  }
}
