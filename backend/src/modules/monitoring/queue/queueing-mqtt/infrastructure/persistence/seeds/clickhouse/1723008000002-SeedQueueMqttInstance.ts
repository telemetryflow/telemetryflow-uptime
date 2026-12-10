import { BaseClickHouseSeed } from '@/database/shared/BaseClickHouseSeed';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';

const INSTANCE_ID = 'a1000010-0001-0000-0000-000000000001';
const HOST = 'mqtt-node-1.local';

const METRIC_NAMES = [
  'db.mqtt.clients_connected',
  'db.mqtt.clients_total',
  'db.mqtt.messages_per_sec',
  'db.mqtt.messages_in_per_sec',
  'db.mqtt.messages_out_per_sec',
  'db.mqtt.bytes_in_per_sec',
  'db.mqtt.bytes_out_per_sec',
  'db.mqtt.topics_count',
  'db.mqtt.subscriptions_count',
  'db.mqtt.retained_messages',
  'db.mqtt.sessions_active',
  'db.mqtt.messages_dropped_per_sec',
  'db.mqtt.uptime_seconds',
];

const TOPICS: Array<{ topic: string; qos: 0 | 1 | 2; retained: boolean }> = [
  { topic: 'telemetry/devices/+/temperature', qos: 1, retained: false },
  { topic: 'telemetry/devices/+/humidity', qos: 1, retained: false },
  { topic: 'edge/gateway/status', qos: 1, retained: true },
  { topic: 'scada/line1/alarms', qos: 2, retained: false },
  { topic: 'fleet/position', qos: 0, retained: false },
  { topic: 'ota/firmware/progress', qos: 1, retained: false },
];

function generateMetricValue(metricName: string, hour: number): number {
  const hourFactor = Math.sin(((hour - 6) * Math.PI) / 12) * 0.5 + 0.5;

  if (metricName === 'db.mqtt.clients_connected')
    return Math.round(120 + hourFactor * 900 + Math.random() * 20);
  if (metricName === 'db.mqtt.clients_total')
    return Math.round(150 + hourFactor * 1100 + Math.random() * 30);
  if (metricName === 'db.mqtt.messages_per_sec')
    return Math.round(400 + hourFactor * 4200 + Math.random() * 120);
  if (metricName === 'db.mqtt.messages_in_per_sec')
    return Math.round(210 + hourFactor * 2300 + Math.random() * 60);
  if (metricName === 'db.mqtt.messages_out_per_sec')
    return Math.round(190 + hourFactor * 2000 + Math.random() * 55);
  if (metricName === 'db.mqtt.bytes_in_per_sec')
    return Math.round(180_000 + hourFactor * 2_400_000 + Math.random() * 40_000);
  if (metricName === 'db.mqtt.bytes_out_per_sec')
    return Math.round(160_000 + hourFactor * 2_100_000 + Math.random() * 38_000);
  if (metricName === 'db.mqtt.topics_count')
    return Math.round(320 + hourFactor * 90 + Math.random() * 6);
  if (metricName === 'db.mqtt.subscriptions_count')
    return Math.round(540 + hourFactor * 1600 + Math.random() * 40);
  if (metricName === 'db.mqtt.retained_messages')
    return Math.round(2_400 + hourFactor * 600 + Math.random() * 80);
  if (metricName === 'db.mqtt.sessions_active')
    return Math.round(90 + hourFactor * 420 + Math.random() * 15);
  if (metricName === 'db.mqtt.messages_dropped_per_sec')
    return Math.round(Math.random() * 4);
  if (metricName === 'db.mqtt.uptime_seconds')
    return Math.round(86400 * 21 + hourFactor * 3600);
  return Math.round(Math.random() * 100);
}

function topicLabels(t: { topic: string; qos: number; retained: boolean }): string {
  return JSON.stringify({ topic: t.topic, qos: String(t.qos), retained: t.retained ? 'true' : 'false' });
}

export class QueueMqttClickHouseMetricsSeed extends BaseClickHouseSeed {
  name = 'QueueMqttMetricsSeed';
  moduleName = 'monitoring-queueing-mqtt';
  order = 1;

  async run(chClient: any, database: string): Promise<void> {
    this.log('Seeding MQTT queueing metrics...');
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

      for (const t of TOPICS) {
        const activity = 0.3 + ((hour + t.topic.length) % 7) / 10;
        rows.push({
          timestamp: toChTs(ts),
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          tenant_id: TENANT_ID,
          instance_id: INSTANCE_ID,
          host: HOST,
          metric_name: 'db.mqtt.topic.messages_per_sec',
          value: Math.round(20 + activity * 900 + Math.random() * 30),
          labels: topicLabels(t),
        });
        rows.push({
          timestamp: toChTs(ts),
          organization_id: ORG_ID,
          workspace_id: WORKSPACE_ID,
          tenant_id: TENANT_ID,
          instance_id: INSTANCE_ID,
          host: HOST,
          metric_name: 'db.mqtt.topic.subscribers',
          value: Math.round(1 + activity * 24 + Math.random() * 3),
          labels: topicLabels(t),
        });
      }
    }

    await chClient.insert({
      table: `${database}.db_mqtt_metrics`,
      values: rows,
      format: 'JSONEachRow',
    });

    this.log(`Seeded ${rows.length} MQTT metric rows (${METRIC_NAMES.length} metrics + ${TOPICS.length} topics, 25h)`);
  }
}
