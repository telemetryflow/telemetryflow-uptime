import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { StatusPageEntity } from "@/modules/monitoring/status-page/infrastructure/persistence/entities/StatusPage.entity";

/**
 * Status Page Query Filter
 */
export interface StatusPageQueryFilter {
  title?: string;
  slug?: string;
  isPublic?: boolean;
  hasActiveIncidents?: boolean;
}

/**
 * Status Page Data Point
 */
export interface StatusPageDataPoint {
  id: string;
  title: string;
  slug: string;
  description?: string;
  isPublic: boolean;
  overallStatus: string;
  monitorCount: number;
  activeIncidentCount: number;
  subscriberCount: number;
  customDomain?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Status Page Query Builder
 * Specialized builder for status pages table in PostgreSQL
 */
@Injectable()
export class StatusPageQueryBuilder extends PostgresQueryBuilder<StatusPageDataPoint> {
  private titleFilter: string | null = null;
  private slugFilter: string | null = null;
  private isPublicFilter: boolean | null = null;
  private hasActiveIncidentsFilter: boolean | null = null;

  constructor(
    @InjectRepository(StatusPageEntity)
    private readonly statusPageRepository: Repository<StatusPageEntity>,
  ) {
    super("status_pages");
  }

  /**
   * Apply status page-specific filter
   */
  applyFilter(filter: StatusPageQueryFilter): this {
    if (filter.title) {
      this.titleFilter = filter.title;
    }
    if (filter.slug) {
      this.slugFilter = filter.slug;
    }
    if (filter.isPublic !== undefined) {
      this.isPublicFilter = filter.isPublic;
    }
    if (filter.hasActiveIncidents !== undefined) {
      this.hasActiveIncidentsFilter = filter.hasActiveIncidents;
    }
    return this;
  }

  /**
   * Filter by title
   */
  title(title: string): this {
    this.titleFilter = title;
    return this;
  }

  /**
   * Filter by slug
   */
  slug(slug: string): this {
    this.slugFilter = slug;
    return this;
  }

  /**
   * Filter by public status
   */
  isPublic(isPublic: boolean): this {
    this.isPublicFilter = isPublic;
    return this;
  }

  /**
   * Override build to add status page-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add status page-specific WHERE conditions
    if (this.titleFilter) {
      this.andWhere({
        field: "title",
        operator: "LIKE",
        value: this.titleFilter,
      });
    }

    if (this.slugFilter) {
      this.andWhere({
        field: "slug",
        operator: "=",
        value: this.slugFilter,
      });
    }

    if (this.isPublicFilter !== null) {
      this.andWhere({
        field: "is_public",
        operator: "=",
        value: this.isPublicFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<StatusPageDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder =
      this.statusPageRepository.createQueryBuilder("status_page");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`status_page.${key} = :${key}`, { [key]: value });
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
      data: data as unknown as StatusPageDataPoint[],
      total,
    };
  }

  /**
   * Get count by public/private
   */
  async getCountByVisibility(): Promise<{ public: number; private: number }> {
    const result = await this.statusPageRepository
      .createQueryBuilder("status_page")
      .select("is_public", "is_public")
      .addSelect("COUNT(*)", "count")
      .groupBy("is_public")
      .getRawMany();

    const counts = { public: 0, private: 0 };
    result.forEach((row) => {
      if (row.is_public) {
        counts.public = parseInt(row.count, 10);
      } else {
        counts.private = parseInt(row.count, 10);
      }
    });

    return counts;
  }

  /**
   * Get total active incidents across all status pages
   */
  async getTotalActiveIncidents(): Promise<number> {
    const result = await this.statusPageRepository
      .createQueryBuilder("status_page")
      .select("SUM(active_incident_count)", "total")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }

  /**
   * Get total subscribers across all status pages
   */
  async getTotalSubscribers(): Promise<number> {
    const result = await this.statusPageRepository
      .createQueryBuilder("status_page")
      .select("SUM(subscriber_count)", "total")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }
}
