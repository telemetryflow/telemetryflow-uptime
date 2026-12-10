import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  QUEUE_MQTT_INSTANCE_REPOSITORY,
  QUEUE_MQTT_METRICS_REPOSITORY,
  IQueueMqttInstanceRepository,
  IQueueMqttMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface MqttSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  connections: number;
  messagesPerSec: number;
  bytesInPerSec: number;
  bytesOutPerSec: number;
  topics: number;
  subscriptions: number;
  retainedMessages: number;
  sessions: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
}

/**
 * Per (instance, metric) the LAST observed value, then summed across the
 * fleet. Latest-per-pair prevents double counting scraped gauges.
 */
function sumLatestPerInstanceMetric(points: LatestPoint[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const p of points) {
    const key = `${p.instanceId}|${p.metricName}`;
    latest.set(key, p.value);
  }
  const sums = new Map<string, number>();
  for (const [key, value] of latest) {
    const metric = key.split('|')[1];
    sums.set(metric, (sums.get(metric) ?? 0) + value);
  }
  return sums;
}

@QueryHandler(GetSummaryQuery)
export class GetSummaryHandler
  implements IQueryHandler<GetSummaryQuery, MqttSummaryResult>
{
  private readonly cache = getModuleCache('queueing-mqtt-summary');

  constructor(
    @Inject(QUEUE_MQTT_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueMqttInstanceRepository,
    @Inject(QUEUE_MQTT_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueMqttMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<MqttSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<MqttSummaryResult>(cacheKey);
    if (cached) return cached;

    const instances = await this.instanceRepo.findByOrgId(
      query.organizationId,
    );

    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;
    for (const inst of instances) {
      switch (inst.status) {
        case 'healthy':
          healthy++;
          break;
        case 'degraded':
          degraded++;
          break;
        case 'unreachable':
          unreachable++;
          break;
        default:
          unknown++;
      }
    }

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.mqtt.clients_connected',
        'db.mqtt.messages_per_sec',
        'db.mqtt.messages_in_per_sec',
        'db.mqtt.messages_out_per_sec',
        'db.mqtt.bytes_in_per_sec',
        'db.mqtt.bytes_out_per_sec',
        'db.mqtt.topics_count',
        'db.mqtt.subscriptions_count',
        'db.mqtt.retained_messages',
        'db.mqtt.sessions_active',
      ],
      sinceMs: 15 * 60_000,
    });

    const sums = sumLatestPerInstanceMetric(
      points.map((p) => ({
        instanceId: p.instanceId,
        metricName: p.metricName,
        value: p.value,
      })),
    );

    const messagesPerSec =
      sums.get('db.mqtt.messages_per_sec') ??
      (sums.get('db.mqtt.messages_in_per_sec') ?? 0) +
        (sums.get('db.mqtt.messages_out_per_sec') ?? 0);

    const result: MqttSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,
      connections: Math.round(sums.get('db.mqtt.clients_connected') ?? 0),
      messagesPerSec: Math.round(messagesPerSec),
      bytesInPerSec: Math.round(sums.get('db.mqtt.bytes_in_per_sec') ?? 0),
      bytesOutPerSec: Math.round(sums.get('db.mqtt.bytes_out_per_sec') ?? 0),
      topics: Math.round(sums.get('db.mqtt.topics_count') ?? 0),
      subscriptions: Math.round(
        sums.get('db.mqtt.subscriptions_count') ?? 0,
      ),
      retainedMessages: Math.round(
        sums.get('db.mqtt.retained_messages') ?? 0,
      ),
      sessions: Math.round(sums.get('db.mqtt.sessions_active') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
