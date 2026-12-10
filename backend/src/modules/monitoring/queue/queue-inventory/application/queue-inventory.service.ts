import { Injectable, NotFoundException } from '@nestjs/common';
import { QueueKafkaInstanceRepository } from '../../queueing-kafka/infrastructure/persistence/repositories/QueueKafkaInstanceRepository';
import { QueueConfluentKafkaInstanceRepository } from '../../queueing-confluent-kafka/infrastructure/persistence/repositories/QueueConfluentKafkaInstanceRepository';
import { QueueRabbitmqInstanceRepository } from '../../queueing-rabbitmq/infrastructure/persistence/repositories/QueueRabbitmqInstanceRepository';
import { NatsCoreInstanceRepository } from '../../nats-core/infrastructure/persistence/repositories/NatsCoreInstanceRepository';
import { NatsJetstreamInstanceRepository } from '../../nats-jetstream/infrastructure/persistence/repositories/NatsJetstreamInstanceRepository';
import { QueueMqttInstanceRepository } from '../../queueing-mqtt/infrastructure/persistence/repositories/QueueMqttInstanceRepository';
import { QueuePubsubInstanceRepository } from '../../queueing-pubsub/infrastructure/persistence/repositories/QueuePubsubInstanceRepository';

export interface QueueInventoryItem {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number;
  status: string;
  lastSeenAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface QueueInventoryListResult {
  instances: QueueInventoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface QueueInventoryStats {
  total: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  byType: Record<string, number>;
}

@Injectable()
export class QueueInventoryService {
  constructor(
    private readonly kafkaRepo: QueueKafkaInstanceRepository,
    private readonly confluentRepo: QueueConfluentKafkaInstanceRepository,
    private readonly rabbitmqRepo: QueueRabbitmqInstanceRepository,
    private readonly natsCoreRepo: NatsCoreInstanceRepository,
    private readonly natsJetstreamRepo: NatsJetstreamInstanceRepository,
    private readonly mqttRepo: QueueMqttInstanceRepository,
    private readonly pubsubRepo: QueuePubsubInstanceRepository,
  ) {}

  async listInstances(
    orgId: string,
    filters: {
      type?: string;
      status?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<QueueInventoryListResult> {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 20;

    const sources = this.resolveSources(filters.type);
    const results = await Promise.all(
      sources.map(({ repo, type }) =>
        repo.findByOrgId(orgId).then((rows) => rows.map((r) => this.toInventoryItem(r, type))),
      ),
    );

    let merged = results.flat();

    if (filters.status) {
      merged = merged.filter((i) => i.status === filters.status);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      merged = merged.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.host.toLowerCase().includes(q) ||
          i.type.toLowerCase().includes(q),
      );
    }

    merged.sort((a, b) => a.name.localeCompare(b.name));

    const total = merged.length;
    const start = (page - 1) * pageSize;
    const paged = merged.slice(start, start + pageSize);

    return {
      instances: paged,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getInstance(id: string, orgId: string): Promise<QueueInventoryItem> {
    const sources = [
      { repo: this.kafkaRepo, type: 'kafka' },
      { repo: this.confluentRepo, type: 'confluent-kafka' },
      { repo: this.rabbitmqRepo, type: 'rabbitmq' },
      { repo: this.natsCoreRepo, type: 'nats-core' },
      { repo: this.natsJetstreamRepo, type: 'nats-jetstream' },
      { repo: this.mqttRepo, type: 'mqtt' },
      { repo: this.pubsubRepo, type: 'pub-sub' },
    ];

    for (const { repo, type } of sources) {
      const instance = await repo.findById(id, orgId);
      if (instance) {
        return this.toInventoryItem(instance, type);
      }
    }

    throw new NotFoundException(`Queue instance ${id} not found`);
  }

  async getStats(orgId: string): Promise<QueueInventoryStats> {
    const sources = [
      { repo: this.kafkaRepo, type: 'kafka' },
      { repo: this.confluentRepo, type: 'confluent-kafka' },
      { repo: this.rabbitmqRepo, type: 'rabbitmq' },
      { repo: this.natsCoreRepo, type: 'nats-core' },
      { repo: this.natsJetstreamRepo, type: 'nats-jetstream' },
      { repo: this.mqttRepo, type: 'mqtt' },
      { repo: this.pubsubRepo, type: 'pub-sub' },
    ];

    const results = await Promise.all(
      sources.map(({ repo, type }) =>
        repo.findByOrgId(orgId).then((rows) => rows.map((r) => this.toInventoryItem(r, type))),
      ),
    );

    const all = results.flat();
    const byType: Record<string, number> = {};
    const stats: QueueInventoryStats = {
      total: 0,
      healthy: 0,
      degraded: 0,
      unreachable: 0,
      unknown: 0,
      byType,
    };

    for (const item of all) {
      stats.total += 1;
      switch (item.status) {
        case 'healthy':
          stats.healthy += 1;
          break;
        case 'degraded':
          stats.degraded += 1;
          break;
        case 'unreachable':
          stats.unreachable += 1;
          break;
        default:
          stats.unknown += 1;
          break;
      }
      byType[item.type] = (byType[item.type] ?? 0) + 1;
    }

    return stats;
  }

  private resolveSources(
    type?: string,
  ): Array<{ repo: QueueRepoLike; type: string }> {
    if (type === 'kafka') {
      return [{ repo: this.kafkaRepo, type: 'kafka' }];
    }
    if (type === 'confluent-kafka') {
      return [{ repo: this.confluentRepo, type: 'confluent-kafka' }];
    }
    if (type === 'rabbitmq') {
      return [{ repo: this.rabbitmqRepo, type: 'rabbitmq' }];
    }
    if (type === 'nats-core') {
      return [{ repo: this.natsCoreRepo, type: 'nats-core' }];
    }
    if (type === 'nats-jetstream') {
      return [{ repo: this.natsJetstreamRepo, type: 'nats-jetstream' }];
    }
    return [
      { repo: this.kafkaRepo, type: 'kafka' },
      { repo: this.confluentRepo, type: 'confluent-kafka' },
      { repo: this.rabbitmqRepo, type: 'rabbitmq' },
      { repo: this.natsCoreRepo, type: 'nats-core' },
      { repo: this.natsJetstreamRepo, type: 'nats-jetstream' },
      { repo: this.mqttRepo, type: 'mqtt' },
      { repo: this.pubsubRepo, type: 'pub-sub' },
    ];
  }

  private toInventoryItem(
    instance: QueueInstanceLike,
    type: string,
  ): QueueInventoryItem {
    return {
      id: instance.id.toString(),
      name: instance.name,
      type: type ?? instance.type,
      host: instance.host,
      port: instance.port,
      status: instance.status,
      lastSeenAt: instance.lastSeenAt,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
    };
  }
}

interface QueueInstanceLike {
  id: { toString(): string };
  name: string;
  type: string;
  host: string;
  port: number;
  status: string;
  lastSeenAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

interface QueueRepoLike {
  findByOrgId(orgId: string): Promise<QueueInstanceLike[]>;
  findById(id: string, orgId: string): Promise<QueueInstanceLike | null>;
}
