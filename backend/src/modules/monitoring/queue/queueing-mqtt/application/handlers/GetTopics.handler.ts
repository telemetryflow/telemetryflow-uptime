import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetTopicsQuery } from '../queries/GetTopics.query';
import {
  QUEUE_MQTT_METRICS_REPOSITORY,
  IQueueMqttMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface MqttTopicRow {
  topic: string;
  messagesPerSec: number;
  subscribers: number;
  qos: number;
  retained: boolean;
  lastPublishedAt: string;
}

interface LatestByTopicMetric {
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetTopicsQuery)
export class GetTopicsHandler
  implements IQueryHandler<GetTopicsQuery, MqttTopicRow[]>
{
  private readonly cache = getModuleCache('queueing-mqtt-topics');

  constructor(
    @Inject(QUEUE_MQTT_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueMqttMetricsRepository,
  ) {}

  async execute(query: GetTopicsQuery): Promise<MqttTopicRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<MqttTopicRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.mqtt.topic.messages_per_sec',
        'db.mqtt.topic.subscribers',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const byTopic = new Map<string, Map<string, LatestByTopicMetric>>();
    for (const p of points) {
      const topic = p.labels?.topic;
      if (!topic) continue;
      let metrics = byTopic.get(topic);
      if (!metrics) {
        metrics = new Map<string, LatestByTopicMetric>();
        byTopic.set(topic, metrics);
      }
      const existing = metrics.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        metrics.set(p.metricName, {
          metricName: p.metricName,
          value: p.value,
          timestamp: p.timestamp,
          labels: p.labels,
        });
      }
    }

    const rows: MqttTopicRow[] = [];
    for (const [topic, metrics] of byTopic) {
      const msgs = metrics.get('db.mqtt.topic.messages_per_sec');
      const subs = metrics.get('db.mqtt.topic.subscribers');
      const labels = msgs?.labels ?? subs?.labels ?? {};
      const qosRaw = Number(labels.qos ?? '1');
      rows.push({
        topic,
        messagesPerSec: Math.round(msgs?.value ?? 0),
        subscribers: Math.round(subs?.value ?? 0),
        qos: qosRaw === 0 || qosRaw === 2 ? qosRaw : 1,
        retained: labels.retained === 'true',
        lastPublishedAt: msgs?.timestamp ?? subs?.timestamp ?? '',
      });
    }

    rows.sort((a, b) => b.messagesPerSec - a.messagesPerSec);
    const result = rows.slice(0, 200);

    this.cache.set(cacheKey, result);
    return result;
  }
}
