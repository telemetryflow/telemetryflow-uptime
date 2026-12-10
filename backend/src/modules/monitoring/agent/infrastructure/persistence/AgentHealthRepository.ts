import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from "typeorm";
import { AgentHealthCheckEntity } from "./entities";
import {
  IAgentHealthRepository,
  AgentHealthCheckRecord,
} from "./IAgentHealthRepository";

@Injectable()
export class AgentHealthRepository implements IAgentHealthRepository {
  constructor(
    @InjectRepository(AgentHealthCheckEntity)
    private readonly repository: Repository<AgentHealthCheckEntity>,
  ) {}

  async save(record: AgentHealthCheckRecord): Promise<void> {
    const entity = this.repository.create({
      agentId: record.agentId,
      status: record.status,
      responseTimeMs: record.responseTimeMs,
      errorMessage: record.errorMessage,
      metrics: record.metrics,
      checkedAt: record.checkedAt,
    });

    await this.repository.save(entity);
  }

  async findByAgentId(
    agentId: string,
    limit: number = 100,
    from?: Date,
    to?: Date,
  ): Promise<AgentHealthCheckRecord[]> {
    const where: Record<string, unknown> = { agentId };

    if (from && to) {
      where.checkedAt = Between(from, to);
    } else if (from) {
      where.checkedAt = MoreThanOrEqual(from);
    } else if (to) {
      where.checkedAt = LessThanOrEqual(to);
    }

    const entities = await this.repository.find({
      where,
      order: { checkedAt: "DESC" },
      take: limit,
    });

    return entities.map((e) => ({
      id: e.id,
      agentId: e.agentId,
      status: e.status,
      responseTimeMs: e.responseTimeMs,
      errorMessage: e.errorMessage,
      metrics: e.metrics || {},
      checkedAt: e.checkedAt,
    }));
  }

  async findLatestByAgentId(
    agentId: string,
  ): Promise<AgentHealthCheckRecord | null> {
    const entity = await this.repository.findOne({
      where: { agentId },
      order: { checkedAt: "DESC" },
    });

    if (!entity) return null;

    return {
      id: entity.id,
      agentId: entity.agentId,
      status: entity.status,
      responseTimeMs: entity.responseTimeMs,
      errorMessage: entity.errorMessage,
      metrics: entity.metrics || {},
      checkedAt: entity.checkedAt,
    };
  }

  async findLatestByAgentIds(
    agentIds: string[],
  ): Promise<Map<string, AgentHealthCheckRecord>> {
    const result = new Map<string, AgentHealthCheckRecord>();
    if (agentIds.length === 0) return result;

    // PostgreSQL DISTINCT ON — one row per agent_id, most recent first
    const rows: AgentHealthCheckEntity[] = await this.repository.query(
      `SELECT DISTINCT ON (agent_id) *
       FROM agent_health_checks
       WHERE agent_id = ANY($1)
       ORDER BY agent_id, checked_at DESC`,
      [agentIds],
    );

    for (const row of rows) {
      result.set(row.agentId ?? row["agent_id"], {
        id: row.id,
        agentId: row.agentId ?? row["agent_id"],
        status: row.status,
        responseTimeMs: row.responseTimeMs ?? row["response_time_ms"],
        errorMessage: row.errorMessage ?? row["error_message"],
        metrics: row.metrics || {},
        checkedAt: row.checkedAt ?? row["checked_at"],
      });
    }

    return result;
  }

  async deleteByAgentId(agentId: string): Promise<void> {
    await this.repository.delete({ agentId });
  }
}
