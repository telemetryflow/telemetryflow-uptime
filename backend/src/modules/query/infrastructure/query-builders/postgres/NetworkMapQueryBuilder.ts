import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { NetworkNodeEntity } from "@/modules/monitoring/network-map/infrastructure/persistence/entities/NetworkNode.entity";

/**
 * Network Map Query Filter
 */
export interface NetworkMapQueryFilter {
  name?: string;
  type?: string;
  types?: string[];
  status?: string;
  statuses?: string[];
  ipAddress?: string;
  hostname?: string;
  cluster?: string;
  namespace?: string;
  region?: string;
  zone?: string;
  tags?: string[];
}

/**
 * Network Node Data Point
 */
export interface NetworkNodeDataPoint {
  id: string;
  name: string;
  type: string;
  status: string;
  ipAddress?: string;
  hostname?: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region?: string;
  zone?: string;
  connectionCount?: number;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Network Map Query Builder
 * Specialized builder for network nodes table in PostgreSQL
 */
@Injectable()
export class NetworkMapQueryBuilder extends PostgresQueryBuilder<NetworkNodeDataPoint> {
  private nameFilter: string | null = null;
  private typeFilter: string | null = null;
  private typesFilter: string[] = [];
  private statusFilter: string | null = null;
  private statusesFilter: string[] = [];
  private ipAddressFilter: string | null = null;
  private hostnameFilter: string | null = null;
  private clusterFilter: string | null = null;
  private namespaceFilter: string | null = null;
  private regionFilter: string | null = null;
  private zoneFilter: string | null = null;
  private tagsFilter: string[] = [];

  constructor(
    @InjectRepository(NetworkNodeEntity)
    private readonly networkNodeRepository: Repository<NetworkNodeEntity>,
  ) {
    super("network_map_nodes");
  }

  /**
   * Apply network node-specific filter
   */
  applyFilter(filter: NetworkMapQueryFilter): this {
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
    if (filter.ipAddress) {
      this.ipAddressFilter = filter.ipAddress;
    }
    if (filter.hostname) {
      this.hostnameFilter = filter.hostname;
    }
    if (filter.cluster) {
      this.clusterFilter = filter.cluster;
    }
    if (filter.namespace) {
      this.namespaceFilter = filter.namespace;
    }
    if (filter.region) {
      this.regionFilter = filter.region;
    }
    if (filter.zone) {
      this.zoneFilter = filter.zone;
    }
    if (filter.tags && filter.tags.length > 0) {
      this.tagsFilter = filter.tags;
    }
    return this;
  }

  /**
   * Filter by node name
   */
  name(name: string): this {
    this.nameFilter = name;
    return this;
  }

  /**
   * Filter by node type
   */
  type(type: string): this {
    this.typeFilter = type;
    return this;
  }

  /**
   * Filter by node status
   */
  status(status: string): this {
    this.statusFilter = status;
    return this;
  }

  /**
   * Filter by IP address
   */
  ipAddress(ipAddress: string): this {
    this.ipAddressFilter = ipAddress;
    return this;
  }

  /**
   * Filter by hostname
   */
  hostname(hostname: string): this {
    this.hostnameFilter = hostname;
    return this;
  }

  /**
   * Filter by cluster
   */
  cluster(cluster: string): this {
    this.clusterFilter = cluster;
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
   * Filter by region
   */
  region(region: string): this {
    this.regionFilter = region;
    return this;
  }

  /**
   * Override build to add network node-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add network node-specific WHERE conditions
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

    if (this.ipAddressFilter) {
      this.andWhere({
        field: "ip_address",
        operator: "=",
        value: this.ipAddressFilter,
      });
    }

    if (this.hostnameFilter) {
      this.andWhere({
        field: "hostname",
        operator: "LIKE",
        value: this.hostnameFilter,
      });
    }

    if (this.clusterFilter) {
      this.andWhere({
        field: "cluster",
        operator: "=",
        value: this.clusterFilter,
      });
    }

    if (this.namespaceFilter) {
      this.andWhere({
        field: "namespace",
        operator: "=",
        value: this.namespaceFilter,
      });
    }

    if (this.regionFilter) {
      this.andWhere({
        field: "region",
        operator: "=",
        value: this.regionFilter,
      });
    }

    if (this.zoneFilter) {
      this.andWhere({
        field: "zone",
        operator: "=",
        value: this.zoneFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<NetworkNodeDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.networkNodeRepository.createQueryBuilder("node");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`node.${key} = :${key}`, { [key]: value });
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
      data: data as NetworkNodeDataPoint[],
      total,
    };
  }

  /**
   * Get node count by status
   */
  async getCountByStatus(): Promise<Record<string, number>> {
    const result = await this.networkNodeRepository
      .createQueryBuilder("node")
      .select("node.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("node.status")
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
   * Get node count by type
   */
  async getCountByType(): Promise<Record<string, number>> {
    const result = await this.networkNodeRepository
      .createQueryBuilder("node")
      .select("node.type", "type")
      .addSelect("COUNT(*)", "count")
      .groupBy("node.type")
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
   * Get node count by cluster
   */
  async getCountByCluster(): Promise<Record<string, number>> {
    const result = await this.networkNodeRepository
      .createQueryBuilder("node")
      .select("node.cluster", "cluster")
      .addSelect("COUNT(*)", "count")
      .where("node.cluster IS NOT NULL")
      .groupBy("node.cluster")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.cluster] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get node count by region
   */
  async getCountByRegion(): Promise<Record<string, number>> {
    const result = await this.networkNodeRepository
      .createQueryBuilder("node")
      .select("node.region", "region")
      .addSelect("COUNT(*)", "count")
      .where("node.region IS NOT NULL")
      .groupBy("node.region")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.region] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get total connection count
   */
  async getTotalConnections(): Promise<number> {
    const result = await this.networkNodeRepository
      .createQueryBuilder("node")
      .select("SUM(connection_count)", "total")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }
}
