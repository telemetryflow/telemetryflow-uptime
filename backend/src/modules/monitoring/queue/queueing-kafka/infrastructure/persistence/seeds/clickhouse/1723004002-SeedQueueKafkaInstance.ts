import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1000004-0001-0000-0000-000000000001';
const HOST = 'kafka-broker-1.local';

const METRIC_NAMES = [
  'db.kafka.brokers_online',
  'db.kafka.brokers_total',
  'db.kafka.active_consumers',
  'db.kafka.active_producers',
  'db.kafka.messages_in_per_sec',
  'db.kafka.bytes_in_per_sec',
  'db.kafka.bytes_out_per_sec',
  'db.kafka.under_replicated_partitions',
  'db.kafka.offline_partitions',
  'db.kafka.isr_shrink_rate',
  'db.kafka.isr_expand_rate',
  'db.kafka.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.kafka.brokers_online')
    return Math.round(2 + Math.random() > 0.05 ? 3 : 2);
  if (metricName === 'db.kafka.brokers_total') return 3;
  if (metricName === 'db.kafka.active_consumers')
    return Math.round(20 + hourFactor * 80 + Math.random() * 5);
  if (metricName === 'db.kafka.active_producers')
    return Math.round(5 + hourFactor * 25 + Math.random() * 3);
  if (metricName === 'db.kafka.messages_in_per_sec')
    return Math.round(2000 + hourFactor * 18000 + Math.random() * 500);
  if (metricName === 'db.kafka.bytes_in_per_sec')
    return Math.round(500_000 + hourFactor * 4_500_000 + Math.random() * 100_000);
  if (metricName === 'db.kafka.bytes_out_per_sec')
    return Math.round(700_000 + hourFactor * 6_000_000 + Math.random() * 150_000);
  if (metricName === 'db.kafka.under_replicated_partitions')
    return Math.random() > 0.8 ? Math.round(Math.random() * 5) : 0;
  if (metricName === 'db.kafka.offline_partitions')
    return Math.random() > 0.95 ? 1 : 0;
  if (metricName === 'db.kafka.isr_shrink_rate')
    return Math.random() > 0.9 ? Math.round(Math.random() * 3) : 0;
  if (metricName === 'db.kafka.isr_expand_rate')
    return Math.random() > 0.9 ? Math.round(Math.random() * 3) : 0;
  if (metricName === 'db.kafka.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class QueueKafkaClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'QueueKafkaMetricsSeed';
  moduleName = 'monitoring-queueing-kafka';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding Kafka queueing metrics...');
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
            labels: JSON.stringify({ broker: 'broker-1', rack: 'zone-a' }),
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_kafka_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for Kafka instance`);
  }
}
