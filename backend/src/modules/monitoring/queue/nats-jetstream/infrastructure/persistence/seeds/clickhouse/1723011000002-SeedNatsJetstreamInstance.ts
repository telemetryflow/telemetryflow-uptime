import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1011000-0001-0000-0000-000000000001';

const METRIC_NAMES = [
  'db.nats.js_streams',
  'db.nats.js_consumers',
  'db.nats.js_messages',
  'db.nats.js_bytes',
  'db.nats.js_msgs_pending',
  'db.nats.js_bytes_pending',
  'db.nats.js_msgs_in_per_sec',
  'db.nats.js_bytes_in_per_sec',
  'db.nats.js_api_total',
  'db.nats.js_api_errors',
  'db.nats.js.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.nats.js_streams')
    return Math.round(8 + hourFactor * 4 + Math.random() * 2);
  if (metricName === 'db.nats.js_consumers')
    return Math.round(20 + hourFactor * 60 + Math.random() * 5);
  if (metricName === 'db.nats.js_messages')
    return Math.round(500_000 + hourFactor * 4_000_000 + Math.random() * 50_000);
  if (metricName === 'db.nats.js_bytes')
    return Math.round(500_000_000 + hourFactor * 4_000_000_000 + Math.random() * 50_000_000);
  if (metricName === 'db.nats.js_msgs_pending')
    return Math.round(1000 + hourFactor * 9000 + Math.random() * 500);
  if (metricName === 'db.nats.js_bytes_pending')
    return Math.round(10_000_000 + hourFactor * 90_000_000 + Math.random() * 5_000_000);
  if (metricName === 'db.nats.js_msgs_in_per_sec')
    return Math.round(500 + hourFactor * 9500 + Math.random() * 300);
  if (metricName === 'db.nats.js_bytes_in_per_sec')
    return Math.round(200_000 + hourFactor * 3_000_000 + Math.random() * 60_000);
  if (metricName === 'db.nats.js_api_total')
    return Math.round(100 + hourFactor * 1500 + Math.random() * 50);
  if (metricName === 'db.nats.js_api_errors')
    return Math.random() > 0.8 ? Math.round(Math.random() * 8) : 0;
  if (metricName === 'db.nats.js.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class NatsJetstreamClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'NatsJetstreamMetricsSeed';
  moduleName = 'monitoring-queue-nats-jetstream';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding NATS JetStream metrics...');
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
            labels: { server: 'nats-js-1', role: 'jetstream', host: 'nats-js-1.local' },
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_nats_jetstream_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for NATS JetStream instance`);
  }
}
