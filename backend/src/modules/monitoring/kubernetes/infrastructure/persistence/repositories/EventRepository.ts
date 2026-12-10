import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, FindOptionsWhere } from "typeorm";
import { KubernetesEvent } from "../../../domain/entities/KubernetesEvent";
import {
  IEventRepository,
  EventFilter,
  EventPagination,
  EventListResult,
} from "../../../domain/repositories/IEventRepository";
import { KubernetesEventEntity } from "../entities";
import { EventMapper } from "../EventMapper";

@Injectable()
export class EventRepository implements IEventRepository {
  constructor(
    @InjectRepository(KubernetesEventEntity)
    private readonly repository: Repository<KubernetesEventEntity>,
  ) {}

  async findById(id: string): Promise<KubernetesEvent | null> {
    const entity = await this.repository.findOne({ where: { id } });
    if (!entity) return null;
    return EventMapper.toDomain(entity);
  }

  async findByClusterId(clusterId: string): Promise<KubernetesEvent[]> {
    const entities = await this.repository.find({
      where: { clusterId },
      order: { lastTimestamp: "DESC" },
    });
    return entities.map((e) => EventMapper.toDomain(e));
  }

  async findAll(
    filter: EventFilter,
    pagination: EventPagination,
  ): Promise<EventListResult> {
    const where: FindOptionsWhere<KubernetesEventEntity> = {
      clusterId: filter.clusterId,
    };
    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.namespaceId) where.namespaceId = filter.namespaceId;
    if (filter.type) where.type = filter.type;
    if (filter.involvedKind) where.involvedKind = filter.involvedKind;

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { lastTimestamp: "DESC" },
    });

    return {
      events: entities.map((e) => EventMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(event: KubernetesEvent): Promise<void> {
    await this.repository.save(EventMapper.toEntity(event));
  }

  async saveMany(events: KubernetesEvent[]): Promise<void> {
    // Chunked inserts: large clusters send thousands of events per sync and a
    // single multi-row upsert exceeds the Postgres bind-parameter limit
    // ("bind message has N parameter formats but 0 parameters").
    const CHUNK_SIZE = 500;
    const entities = events.map((e) => EventMapper.toEntity(e));
    for (let i = 0; i < entities.length; i += CHUNK_SIZE) {
      await this.repository.save(entities.slice(i, i + CHUNK_SIZE));
    }
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.repository.delete(ids);
  }

  async deleteByClusterId(clusterId: string): Promise<void> {
    await this.repository.delete({ clusterId });
  }

  async countByClusterId(clusterId: string): Promise<number> {
    return this.repository.count({ where: { clusterId } });
  }
}
