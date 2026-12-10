import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Like, MoreThanOrEqual } from "typeorm";
import { Agent } from "../../domain/aggregates";
import { AgentId } from "../../domain/value-objects";
import {
  IAgentRepository,
  AgentFilter,
  AgentPagination,
  AgentListResult,
} from "../../domain/repositories";
import { AgentEntity } from "./entities";
import { AgentMapper } from "./AgentMapper";

@Injectable()
export class AgentRepository implements IAgentRepository {
  constructor(
    @InjectRepository(AgentEntity)
    private readonly repository: Repository<AgentEntity>,
  ) {}

  async findById(id: AgentId): Promise<Agent | null> {
    const entity = await this.repository.findOne({
      where: { id: id.getValue(), deletedAt: IsNull() },
    });

    if (!entity) return null;
    return AgentMapper.toDomain(entity);
  }

  async findByName(
    name: string,
    organizationId: string,
  ): Promise<Agent | null> {
    const entity = await this.repository.findOne({
      where: { name, organizationId, deletedAt: IsNull() },
    });

    if (!entity) return null;
    return AgentMapper.toDomain(entity);
  }

  async findByHost(
    host: string,
    organizationId: string,
  ): Promise<Agent | null> {
    const entity = await this.repository.findOne({
      where: { host, organizationId, deletedAt: IsNull() },
    });

    if (!entity) return null;
    return AgentMapper.toDomain(entity);
  }

  async findAll(
    filter: AgentFilter,
    pagination: AgentPagination,
  ): Promise<AgentListResult> {
    const where: Record<string, unknown> = { deletedAt: IsNull() };

    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.workspaceId) where.workspaceId = filter.workspaceId;
    if (filter.tenantId) where.tenantId = filter.tenantId;
    if (filter.type) where.type = filter.type;
    if (filter.status) where.status = filter.status;
    if (filter.name) where.name = Like(`%${filter.name}%`);
    if (filter.host) where.host = Like(`%${filter.host}%`);

    if (filter.lastSeenWithinMinutes != null) {
      const threshold = new Date();
      threshold.setMinutes(threshold.getMinutes() - filter.lastSeenWithinMinutes);
      where.lastHeartbeat = MoreThanOrEqual(threshold);
    }

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { createdAt: "DESC" },
    });

    return {
      agents: entities.map((e) => AgentMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async findStaleAgents(
    thresholdMinutes: number,
    organizationId?: string,
  ): Promise<Agent[]> {
    const thresholdDate = new Date();
    thresholdDate.setMinutes(thresholdDate.getMinutes() - thresholdMinutes);

    const queryBuilder = this.repository
      .createQueryBuilder("agent")
      .where("agent.deleted_at IS NULL")
      .andWhere(
        "(agent.last_heartbeat IS NULL OR agent.last_heartbeat < :threshold)",
        {
          threshold: thresholdDate,
        },
      );

    if (organizationId) {
      queryBuilder.andWhere("agent.organization_id = :organizationId", {
        organizationId,
      });
    }

    const entities = await queryBuilder.getMany();
    return entities.map((e) => AgentMapper.toDomain(e));
  }

  async save(agent: Agent): Promise<void> {
    const entity = AgentMapper.toEntity(agent);
    await this.repository.save(entity);
  }

  async delete(id: AgentId): Promise<void> {
    await this.repository.delete({ id: id.getValue() });
  }

  async softDelete(id: AgentId): Promise<void> {
    await this.repository.softDelete({ id: id.getValue() });
  }
}
