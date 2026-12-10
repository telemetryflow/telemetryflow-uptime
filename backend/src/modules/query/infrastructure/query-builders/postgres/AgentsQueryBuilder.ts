import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { AgentQueryFilter } from "../../../domain/types/infrastructure-queries.types";
import { AgentEntity } from "@/modules/monitoring/agent/infrastructure/persistence/entities/Agent.entity";

/**
 * Agent Data Point
 */
export interface AgentDataPoint {
  id: string;
  name: string;
  type: string;
  status: string;
  host: string;
  port?: number;
  version?: string;
  labels?: Record<string, string>;
  lastHeartbeatAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agents Query Builder
 * Specialized builder for monitoring agents table in PostgreSQL
 */
@Injectable()
export class AgentsQueryBuilder extends PostgresQueryBuilder<AgentDataPoint> {
  private nameFilter: string | null = null;
  private typeFilter: string | null = null;
  private typesFilter: string[] = [];
  private statusFilter: string | null = null;
  private statusesFilter: string[] = [];
  private hostFilter: string | null = null;
  private versionFilter: string | null = null;
  private labelsFilter: Record<string, string> = {};

  constructor(
    @InjectRepository(AgentEntity)
    private readonly agentRepository: Repository<AgentEntity>,
  ) {
    super("agents");
  }

  /**
   * Apply agents-specific filter
   */
  applyFilter(filter: AgentQueryFilter): this {
    if (filter.name) {
      this.nameFilter = filter.name;
    }
    if (filter.type) {
      this.typeFilter = filter.type;
    }
    if (filter.types && filter.types.length > 0) {
      this.typesFilter = filter.types;
    }
    if (filter.status) {
      this.statusFilter = filter.status;
    }
    if (filter.statuses && filter.statuses.length > 0) {
      this.statusesFilter = filter.statuses;
    }
    if (filter.host) {
      this.hostFilter = filter.host;
    }
    if (filter.version) {
      this.versionFilter = filter.version;
    }
    if (filter.labels) {
      this.labelsFilter = filter.labels;
    }
    return this;
  }

  /**
   * Filter by agent name
   */
  name(name: string): this {
    this.nameFilter = name;
    return this;
  }

  /**
   * Filter by agent type
   */
  type(type: string): this {
    this.typeFilter = type;
    return this;
  }

  /**
   * Filter by agent status
   */
  status(status: string): this {
    this.statusFilter = status;
    return this;
  }

  /**
   * Filter by host
   */
  host(host: string): this {
    this.hostFilter = host;
    return this;
  }

  /**
   * Override build to add agent-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add agent-specific WHERE conditions
    if (this.nameFilter) {
      this.andWhere({
        field: "name",
        operator: "LIKE",
        value: this.nameFilter,
      });
    }

    if (this.typeFilter) {
      this.andWhere({
        field: "type",
        operator: "=",
        value: this.typeFilter,
      });
    }

    if (this.typesFilter.length > 0) {
      this.andWhere({
        field: "type",
        operator: "IN",
        value: this.typesFilter,
      });
    }

    if (this.statusFilter) {
      this.andWhere({
        field: "status",
        operator: "=",
        value: this.statusFilter,
      });
    }

    if (this.statusesFilter.length > 0) {
      this.andWhere({
        field: "status",
        operator: "IN",
        value: this.statusesFilter,
      });
    }

    if (this.hostFilter) {
      this.andWhere({
        field: "host",
        operator: "LIKE",
        value: this.hostFilter,
      });
    }

    if (this.versionFilter) {
      this.andWhere({
        field: "version",
        operator: "=",
        value: this.versionFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<AgentDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.agentRepository.createQueryBuilder("agent");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`agent.${key} = :${key}`, { [key]: value });
    });

    // Apply pagination
    if (this.limitValue) {
      queryBuilder.take(this.limitValue);
    }
    if (this.offsetValue) {
      queryBuilder.skip(this.offsetValue);
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data: data as AgentDataPoint[],
      total,
    };
  }

  /**
   * Get agent count by status
   */
  async getCountByStatus(): Promise<Record<string, number>> {
    const result = await this.agentRepository
      .createQueryBuilder("agent")
      .select("agent.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("agent.status")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.status] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get agent count by type
   */
  async getCountByType(): Promise<Record<string, number>> {
    const result = await this.agentRepository
      .createQueryBuilder("agent")
      .select("agent.type", "type")
      .addSelect("COUNT(*)", "count")
      .groupBy("agent.type")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.type] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }
}
