import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';

const INSTANCE_ID = 'a1000011-0001-0000-0000-000000000001';
const HOST = 'pubsub.googleapis.com';

const METRIC_NAMES = [
  'db.pubsub.topics_total',
  'db.pubsub.subscriptions_total',
  'db.pubsub.publish_rate',
  'db.pubsub.subscribe_rate',
  'db.pubsub.unacked_messages',
  'db.pubsub.dead_letter_topics',
  'db.pubsub.avg_message_size_bytes',
  'db.pubsub.total_storage_bytes',
  'db.pubsub.ack_rate',
  'db.pubsub.pull_ack_latency_ms',
  'db.pubsub.uptime_seconds',
];

const SUBSCRIPTIONS: Array<{ subscription: string; topic: string; deadLetter: boolean; status: string }> = [
  { subscription: 'telemetry-otlp-processor', topic: 'telemetry-otlp', deadLetter: false, status: 'active' },
  { subscription: 'alert-evaluator', topic: 'alert-signals', deadLetter: false, status: 'active' },
  { subscription: 'report-generator', topic: 'report-requests', deadLetter: false, status: 'active' },
  { subscription: 'audit-archiver', topic: 'audit-events', deadLetter: true, status: 'active' },
  { subscription: 'notify-dispatcher', topic: 'notifications', deadLetter: false, status: 'paused' },
  { subscription: 'sync-backfill', topic: 'correlations', deadLetter: false, status: 'error' },
];

function generateMetricValue(metricName: string, hour: number): number {
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.pubsub.topics_total')
    return Math.round(28 + hourFactor * 6);
  if (metricName === 'db.pubsub.subscriptions_total')
    return Math.round(52 + hourFactor * 14 + Math.random() * 2);
  if (metricName === 'db.pubsub.publish_rate')
    return Math.round(900 + hourFactor * 5200 + Math.random() * 150);
  if (metricName === 'db.pubsub.subscribe_rate')
    return Math.round(860 + hourFactor * 5000 + Math.random() * 140);
  if (metricName === 'db.pubsub.unacked_messages')
    return Math.round(40 + hourFactor * 900 + Math.random() * 60);
  if (metricName === 'db.pubsub.dead_letter_topics')
    return Math.round(1 + Math.random() * 2);
  if (metricName === 'db.pubsub.avg_message_size_bytes')
    return Math.round(2_400 + hourFactor * 1_800 + Math.random() * 200);
  if (metricName === 'db.pubsub.total_storage_bytes')
    return Math.round(18_000_000_000 + hourFactor * 6_000_000_000);
  if (metricName === 'db.pubsub.ack_rate')
    return Math.round(840 + hourFactor * 4900 + Math.random() * 120);
  if (metricName === 'db.pubsub.pull_ack_latency_ms')
    return Math.round(18 + hourFactor * 60 + Math.random() * 8);
  if (metricName === 'db.pubsub.uptime_seconds')
    return Math.round(86400 * 30 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

function subLabels(s: { subscription: string; topic: string; deadLetter: boolean; status: string }): string {
  return JSON.stringify({
    subscription: s.subscription,
    topic: s.topic,
    dead_letter: s.deadLetter ? 'true' : 'false',
    status: s.status,
  });
}

export class QueuePubsubClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'QueuePubsubMetricsSeed';
  moduleName = 'monitoring-queueing-pubsub';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding Pub/Sub queueing metrics...');
    const ORG_ID = resolveSeedOrgIdSync();
    const now = new Date();
    const rows: any[] = [];

    const toChTs = (d: Date) =>
      d.toISOString().replace('T', ' ').replace('Z', '');

    for (let h = 24; h >= 0; h--) {
      const ts = new Date(now.getTime() - h * 3_600_000);
      const hour = ts.getUTCHours();

      for (const metricName of METRIC_NAMES) {
        rows.push({
          timestamp: toChTs(ts),
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          tenant_id: TENANT_ID,
          instance_id: INSTANCE_ID,
          host: HOST,
          metric_name: metricName,
          value: generateMetricValue(metricName, hour),
          labels: '{}',
        });
      }

      for (const s of SUBSCRIPTIONS) {
        const activity = 0.3 + ((hour + s.subscription.length) % 7) / 10;
        rows.push({
          timestamp: toChTs(ts),
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          tenant_id: TENANT_ID,
          instance_id: INSTANCE_ID,
          host: HOST,
          metric_name: 'db.pubsub.subscription.ack_rate',
          value: Math.round(30 + activity * 800 + Math.random() * 25),
          labels: subLabels(s),
        });
        rows.push({
          timestamp: toChTs(ts),
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          tenant_id: TENANT_ID,
          instance_id: INSTANCE_ID,
          host: HOST,
          metric_name: 'db.pubsub.subscription.unacked',
          value: Math.round(Math.random() * 180),
          labels: subLabels(s),
        });
      }
    }

    await chClient.insert({
      table: `${database}.db_pubsub_metrics`,
      values: rows,
      format: 'JSONEachRow',
    });

    this.log(`Seeded ${rows.length} Pub/Sub metric rows (${METRIC_NAMES.length} metrics + ${SUBSCRIPTIONS.length} subscriptions, 25h)`);
  }
}
