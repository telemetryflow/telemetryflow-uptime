import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a1000006-0001-0000-0000-000000000001';
const HOST = 'rabbitmq-node-1.local';

const METRIC_NAMES = [
  'db.rabbitmq.connections',
  'db.rabbitmq.channels',
  'db.rabbitmq.consumers',
  'db.rabbitmq.queues_total',
  'db.rabbitmq.messages_ready',
  'db.rabbitmq.messages_unacknowledged',
  'db.rabbitmq.messages_total',
  'db.rabbitmq.publish_rate',
  'db.rabbitmq.deliver_rate',
  'db.rabbitmq.ack_rate',
  'db.rabbitmq.memory_used_bytes',
  'db.rabbitmq.uptime_seconds',
];

function generateMetricValue(metricName: string, hour: number): number {
  // Simulate daily traffic cycle: peak at 10am-2pm, low at 2am-6am
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.rabbitmq.connections')
    return Math.round(15 + hourFactor * 60 + Math.random() * 5);
  if (metricName === 'db.rabbitmq.channels')
    return Math.round(30 + hourFactor * 120 + Math.random() * 10);
  if (metricName === 'db.rabbitmq.consumers')
    return Math.round(10 + hourFactor * 50 + Math.random() * 5);
  if (metricName === 'db.rabbitmq.queues_total')
    return Math.round(40 + hourFactor * 20 + Math.random() * 3);
  if (metricName === 'db.rabbitmq.messages_ready')
    return Math.round(100 + hourFactor * 5000 + Math.random() * 200);
  if (metricName === 'db.rabbitmq.messages_unacknowledged')
    return Math.round(5 + hourFactor * 80 + Math.random() * 15);
  if (metricName === 'db.rabbitmq.messages_total')
    return Math.round(120 + hourFactor * 6000 + Math.random() * 300);
  if (metricName === 'db.rabbitmq.publish_rate')
    return Math.round(50 + hourFactor * 1500 + Math.random() * 50);
  if (metricName === 'db.rabbitmq.deliver_rate')
    return Math.round(45 + hourFactor * 1400 + Math.random() * 50);
  if (metricName === 'db.rabbitmq.ack_rate')
    return Math.round(40 + hourFactor * 1380 + Math.random() * 40);
  if (metricName === 'db.rabbitmq.memory_used_bytes')
    return Math.round(80_000_000 + hourFactor * 200_000_000 + Math.random() * 10_000_000);
  if (metricName === 'db.rabbitmq.uptime_seconds')
    return Math.round(86400 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

export class QueueRabbitmqClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'QueueRabbitmqMetricsSeed';
  moduleName = 'monitoring-queueing-rabbitmq';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding RabbitMQ queueing metrics...');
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
            labels: JSON.stringify({ node: 'node-1', vhost: '/' }),
          });
        }
      }
    }

    // Insert in batches of 5000
    const BATCH_SIZE = 5000;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      await chClient.insert({
        table: `${database}.db_rabbitmq_metrics`,
        values: batch,
        format: 'JSONEachRow',
      });
    }

    this.log(`Seeded ${rows.length} metric points for RabbitMQ instance`);
  }
}
