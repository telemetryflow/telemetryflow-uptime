import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { MonitorEntity } from "@/modules/monitoring/uptime/infrastructure/persistence/entities/Monitor.entity";

/**
 * Uptime Monitor Query Filter
 */
export interface UptimeMonitorQueryFilter {
  name?: string;
  type?: string;
  types?: string[];
  status?: string;
  statuses?: string[];
  url?: string;
  host?: string;
  isActive?: boolean;
  isPaused?: boolean;
  groupId?: string;
  tags?: string[];
}

/**
 * Uptime Monitor Data Point
 */
export interface UptimeMonitorDataPoint {
  id: string;
  name: string;
  type: string;
  status: string;
  url?: string;
  host?: string;
  port?: number;
  interval: number;
  timeout: number;
  isActive: boolean;
  isPaused: boolean;
  groupId?: string;
  lastCheckAt?: Date;
  lastCheckStatus?: string;
  lastResponseTime?: number;
  nextCheckAt?: Date;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Uptime Query Builder
 * Specialized builder for uptime monitors table in PostgreSQL
 */
@Injectable()
export class UptimeQueryBuilder extends PostgresQueryBuilder<UptimeMonitorDataPoint> {
  private nameFilter: string | null = null;
  private typeFilter: string | null = null;
  private typesFilter: string[] = [];
  private statusFilter: string | null = null;
  private statusesFilter: string[] = [];
  private urlFilter: string | null = null;
  private hostFilter: string | null = null;
  private isActiveFilter: boolean | null = null;
  private isPausedFilter: boolean | null = null;
  private groupIdFilter: string | null = null;
  private tagsFilter: string[] = [];

  constructor(
    @InjectRepository(MonitorEntity)
    private readonly monitorRepository: Repository<MonitorEntity>,
  ) {
    super("uptime_monitors");
  }

  /**
   * Apply uptime monitor-specific filter
   */
  applyFilter(filter: UptimeMonitorQueryFilter): this {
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
    if (filter.url) {
      this.urlFilter = filter.url;
    }
    if (filter.host) {
      this.hostFilter = filter.host;
    }
    if (filter.isActive !== undefined) {
      this.isActiveFilter = filter.isActive;
    }
    if (filter.isPaused !== undefined) {
      this.isPausedFilter = filter.isPaused;
    }
    if (filter.groupId) {
      this.groupIdFilter = filter.groupId;
    }
    if (filter.tags && filter.tags.length > 0) {
      this.tagsFilter = filter.tags;
    }
    return this;
  }

  /**
   * Filter by monitor name
   */
  name(name: string): this {
    this.nameFilter = name;
    return this;
  }

  /**
   * Filter by monitor type
   */
  type(type: string): this {
    this.typeFilter = type;
    return this;
  }

  /**
   * Filter by monitor status
   */
  status(status: string): this {
    this.statusFilter = status;
    return this;
  }

  /**
   * Filter by URL
   */
  url(url: string): this {
    this.urlFilter = url;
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
   * Filter by active status
   */
  isActive(isActive: boolean): this {
    this.isActiveFilter = isActive;
    return this;
  }

  /**
   * Filter by paused status
   */
  isPaused(isPaused: boolean): this {
    this.isPausedFilter = isPaused;
    return this;
  }

  /**
   * Filter by group ID
   */
  groupId(groupId: string): this {
    this.groupIdFilter = groupId;
    return this;
  }

  /**
   * Override build to add uptime monitor-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add uptime monitor-specific WHERE conditions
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

    if (this.urlFilter) {
      this.andWhere({
        field: "url",
        operator: "LIKE",
        value: this.urlFilter,
      });
    }

    if (this.hostFilter) {
      this.andWhere({
        field: "host",
        operator: "LIKE",
        value: this.hostFilter,
      });
    }

    if (this.isActiveFilter !== null) {
      this.andWhere({
        field: "is_active",
        operator: "=",
        value: this.isActiveFilter,
      });
    }

    if (this.isPausedFilter !== null) {
      this.andWhere({
        field: "maintenance_mode",
        operator: "=",
        value: this.isPausedFilter,
      });
    }

    if (this.groupIdFilter) {
      this.andWhere({
        field: "group_id",
        operator: "=",
        value: this.groupIdFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<UptimeMonitorDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.monitorRepository.createQueryBuilder("monitor");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`monitor.${key} = :${key}`, { [key]: value });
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
      data: data as UptimeMonitorDataPoint[],
      total,
    };
  }

  /**
   * Get monitor count by status
   */
  async getCountByStatus(): Promise<Record<string, number>> {
    const result = await this.monitorRepository
      .createQueryBuilder("monitor")
      .select("monitor.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("monitor.status")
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
   * Get monitor count by type
   */
  async getCountByType(): Promise<Record<string, number>> {
    const result = await this.monitorRepository
      .createQueryBuilder("monitor")
      .select("monitor.type", "type")
      .addSelect("COUNT(*)", "count")
      .groupBy("monitor.type")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.type] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get average uptime percentage
   */
  async getAverageUptime(): Promise<number> {
    const result = await this.monitorRepository
      .createQueryBuilder("monitor")
      .select("AVG(CASE WHEN status = 'up' THEN 100 ELSE 0 END)", "avg_uptime")
      .getRawOne();

    return parseFloat(result?.avg_uptime || "0");
  }

  /**
   * Get average response time
   */
  async getAverageResponseTime(): Promise<number> {
    const result = await this.monitorRepository
      .createQueryBuilder("monitor")
      .select("AVG(last_response_time)", "avg_response_time")
      .where("last_response_time IS NOT NULL")
      .getRawOne();

    return parseFloat(result?.avg_response_time || "0");
  }
}
