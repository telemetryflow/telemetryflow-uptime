import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { ServiceEntity } from "@/modules/monitoring/service-map/infrastructure/persistence/entities/Service.entity";

/**
 * Service Map Query Filter
 */
export interface ServiceMapQueryFilter {
  name?: string;
  type?: string;
  types?: string[];
  status?: string;
  statuses?: string[];
  namespace?: string;
  environment?: string;
  tags?: string[];
}

/**
 * Service Data Point
 */
export interface ServiceDataPoint {
  id: string;
  name: string;
  type: string;
  status: string;
  version?: string;
  description?: string;
  endpoint?: string;
  namespace?: string;
  environment?: string;
  healthScore?: number;
  dependencyCount?: number;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Service Map Query Builder
 * Specialized builder for services table in PostgreSQL
 */
@Injectable()
export class ServiceMapQueryBuilder extends PostgresQueryBuilder<ServiceDataPoint> {
  private nameFilter: string | null = null;
  private typeFilter: string | null = null;
  private typesFilter: string[] = [];
  private statusFilter: string | null = null;
  private statusesFilter: string[] = [];
  private namespaceFilter: string | null = null;
  private environmentFilter: string | null = null;
  private tagsFilter: string[] = [];

  constructor(
    @InjectRepository(ServiceEntity)
    private readonly serviceRepository: Repository<ServiceEntity>,
  ) {
    super("service_map_services");
  }

  /**
   * Apply service-specific filter
   */
  applyFilter(filter: ServiceMapQueryFilter): this {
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
    if (filter.namespace) {
      this.namespaceFilter = filter.namespace;
    }
    if (filter.environment) {
      this.environmentFilter = filter.environment;
    }
    if (filter.tags && filter.tags.length > 0) {
      this.tagsFilter = filter.tags;
    }
    return this;
  }

  /**
   * Filter by service name
   */
  name(name: string): this {
    this.nameFilter = name;
    return this;
  }

  /**
   * Filter by service type
   */
  type(type: string): this {
    this.typeFilter = type;
    return this;
  }

  /**
   * Filter by service status
   */
  status(status: string): this {
    this.statusFilter = status;
    return this;
  }

  /**
   * Filter by namespace
   */
  namespace(namespace: string): this {
    this.namespaceFilter = namespace;
    return this;
  }

  /**
   * Filter by environment
   */
  environment(environment: string): this {
    this.environmentFilter = environment;
    return this;
  }

  /**
   * Override build to add service-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add service-specific WHERE conditions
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

    if (this.namespaceFilter) {
      this.andWhere({
        field: "namespace",
        operator: "=",
        value: this.namespaceFilter,
      });
    }

    if (this.environmentFilter) {
      this.andWhere({
        field: "environment",
        operator: "=",
        value: this.environmentFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<ServiceDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.serviceRepository.createQueryBuilder("service");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`service.${key} = :${key}`, { [key]: value });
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
      data: data as ServiceDataPoint[],
      total,
    };
  }

  /**
   * Get service count by status
   */
  async getCountByStatus(): Promise<Record<string, number>> {
    const result = await this.serviceRepository
      .createQueryBuilder("service")
      .select("service.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("service.status")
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
   * Get service count by type
   */
  async getCountByType(): Promise<Record<string, number>> {
    const result = await this.serviceRepository
      .createQueryBuilder("service")
      .select("service.type", "type")
      .addSelect("COUNT(*)", "count")
      .groupBy("service.type")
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
   * Get service count by environment
   */
  async getCountByEnvironment(): Promise<Record<string, number>> {
    const result = await this.serviceRepository
      .createQueryBuilder("service")
      .select("service.environment", "environment")
      .addSelect("COUNT(*)", "count")
      .groupBy("service.environment")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.environment] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get average health score
   */
  async getAverageHealthScore(): Promise<number> {
    const result = await this.serviceRepository
      .createQueryBuilder("service")
      .select("AVG(health_score)", "avg_health")
      .where("health_score IS NOT NULL")
      .getRawOne();

    return parseFloat(result?.avg_health || "0");
  }

  /**
   * Get total dependency count
   */
  async getTotalDependencies(): Promise<number> {
    const result = await this.serviceRepository
      .createQueryBuilder("service")
      .select("SUM(dependency_count)", "total")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }
}
