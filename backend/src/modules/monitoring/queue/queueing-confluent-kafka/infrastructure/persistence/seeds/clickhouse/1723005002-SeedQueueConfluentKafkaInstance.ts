import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1000005-0001-0000-0000-000000000001';
const HOST = 'confluent-kafka-broker-1.local';

const METRIC_NAMES = [
  'db.confluent_kafka.brokers_online',
  'db.confluent_kafka.brokers_total',
  'db.confluent_kafka.active_consumers',
  'db.confluent_kafka.active_producers',
  'db.confluent_kafka.messages_in_per_sec',
  'db.confluent_kafka.bytes_in_per_sec',
  'db.confluent_kafka.bytes_out_per_sec',
  'db.confluent_kafka.under_replicated_partitions',
  'db.confluent_kafka.offline_partitions',
  'db.confluent_kafka.isr_shrink_rate',
  'db.confluent_kafka.isr_expand_rate',
  'db.confluent_kafka.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.confluent_kafka.brokers_online')
    return Math.random() > 0.05 ? 5 : 4;
  if (metricName === 'db.confluent_kafka.brokers_total') return 5;
  if (metricName === 'db.confluent_kafka.active_consumers')
    return Math.round(35 + hourFactor * 120 + Math.random() * 8);
  if (metricName === 'db.confluent_kafka.active_producers')
    return Math.round(10 + hourFactor * 40 + Math.random() * 5);
  if (metricName === 'db.confluent_kafka.messages_in_per_sec')
    return Math.round(3000 + hourFactor * 27000 + Math.random() * 800);
  if (metricName === 'db.confluent_kafka.bytes_in_per_sec')
    return Math.round(800_000 + hourFactor * 7_000_000 + Math.random() * 150_000);
  if (metricName === 'db.confluent_kafka.bytes_out_per_sec')
    return Math.round(1_000_000 + hourFactor * 9_000_000 + Math.random() * 200_000);
  if (metricName === 'db.confluent_kafka.under_replicated_partitions')
    return Math.random() > 0.8 ? Math.round(Math.random() * 4) : 0;
  if (metricName === 'db.confluent_kafka.offline_partitions')
    return Math.random() > 0.95 ? 1 : 0;
  if (metricName === 'db.confluent_kafka.isr_shrink_rate')
    return Math.random() > 0.9 ? Math.round(Math.random() * 2) : 0;
  if (metricName === 'db.confluent_kafka.isr_expand_rate')
    return Math.random() > 0.9 ? Math.round(Math.random() * 2) : 0;
  if (metricName === 'db.confluent_kafka.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class QueueConfluentKafkaClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'QueueConfluentKafkaMetricsSeed';
  moduleName = 'monitoring-queueing-confluent-kafka';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding Confluent Kafka queueing metrics...');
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
            labels: JSON.stringify({ broker: 'broker-1', cluster: 'confluent-prod' }),
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_confluent_kafka_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for Confluent Kafka instance`);
  }
}
