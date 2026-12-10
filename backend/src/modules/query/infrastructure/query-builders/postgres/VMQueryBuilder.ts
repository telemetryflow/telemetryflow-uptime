import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { VirtualMachineEntity } from "@/modules/monitoring/vm/infrastructure/persistence/entities/VirtualMachine.entity";

/**
 * VM Query Filter
 */
export interface VMQueryFilter {
  name?: string;
  hostname?: string;
  provider?: string;
  providers?: string[];
  status?: string;
  statuses?: string[];
  osType?: string;
  osTypes?: string[];
  region?: string;
  zone?: string;
  instanceType?: string;
  agentId?: string;
  labels?: Record<string, string>;
  tags?: Record<string, string>;
}

/**
 * VM Data Point
 */
export interface VMDataPoint {
  id: string;
  name: string;
  hostname?: string;
  provider: string;
  status: string;
  osType?: string;
  osVersion?: string;
  region?: string;
  zone?: string;
  instanceType?: string;
  instanceId?: string;
  ipAddress?: string;
  privateIpAddress?: string;
  agentId?: string;
  cpuCores?: number;
  memoryMb?: number;
  diskGb?: number;
  labels?: Record<string, string>;
  tags?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * VM Query Builder
 * Specialized builder for VMs table in PostgreSQL
 */
@Injectable()
export class VMQueryBuilder extends PostgresQueryBuilder<VMDataPoint> {
  private nameFilter: string | null = null;
  private hostnameFilter: string | null = null;
  private providerFilter: string | null = null;
  private providersFilter: string[] = [];
  private statusFilter: string | null = null;
  private statusesFilter: string[] = [];
  private osTypeFilter: string | null = null;
  private osTypesFilter: string[] = [];
  private regionFilter: string | null = null;
  private zoneFilter: string | null = null;
  private instanceTypeFilter: string | null = null;
  private agentIdFilter: string | null = null;
  private labelsFilter: Record<string, string> = {};
  private tagsFilter: Record<string, string> = {};

  constructor(
    @InjectRepository(VirtualMachineEntity)
    private readonly vmRepository: Repository<VirtualMachineEntity>,
  ) {
    super("vms");
  }

  /**
   * Apply VM-specific filter
   */
  applyFilter(filter: VMQueryFilter): this {
    if (filter.name) {
      this.nameFilter = filter.name;
    }
    if (filter.hostname) {
      this.hostnameFilter = filter.hostname;
    }
    if (filter.provider) {
      this.providerFilter = filter.provider;
    }
    if (filter.providers && filter.providers.length > 0) {
      this.providersFilter = filter.providers;
    }
    if (filter.status) {
      this.statusFilter = filter.status;
    }
    if (filter.statuses && filter.statuses.length > 0) {
      this.statusesFilter = filter.statuses;
    }
    if (filter.osType) {
      this.osTypeFilter = filter.osType;
    }
    if (filter.osTypes && filter.osTypes.length > 0) {
      this.osTypesFilter = filter.osTypes;
    }
    if (filter.region) {
      this.regionFilter = filter.region;
    }
    if (filter.zone) {
      this.zoneFilter = filter.zone;
    }
    if (filter.instanceType) {
      this.instanceTypeFilter = filter.instanceType;
    }
    if (filter.agentId) {
      this.agentIdFilter = filter.agentId;
    }
    if (filter.labels) {
      this.labelsFilter = filter.labels;
    }
    if (filter.tags) {
      this.tagsFilter = filter.tags;
    }
    return this;
  }

  /**
   * Filter by VM name
   */
  name(name: string): this {
    this.nameFilter = name;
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
   * Filter by provider
   */
  provider(provider: string): this {
    this.providerFilter = provider;
    return this;
  }

  /**
   * Filter by status
   */
  status(status: string): this {
    this.statusFilter = status;
    return this;
  }

  /**
   * Filter by OS type
   */
  osType(osType: string): this {
    this.osTypeFilter = osType;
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
   * Filter by instance type
   */
  instanceType(instanceType: string): this {
    this.instanceTypeFilter = instanceType;
    return this;
  }

  /**
   * Override build to add VM-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add VM-specific WHERE conditions
    if (this.nameFilter) {
      this.andWhere({
        field: "name",
        operator: "LIKE",
        value: this.nameFilter,
      });
    }

    if (this.hostnameFilter) {
      this.andWhere({
        field: "hostname",
        operator: "LIKE",
        value: this.hostnameFilter,
      });
    }

    if (this.providerFilter) {
      this.andWhere({
        field: "provider",
        operator: "=",
        value: this.providerFilter,
      });
    }

    if (this.providersFilter.length > 0) {
      this.andWhere({
        field: "provider",
        operator: "IN",
        value: this.providersFilter,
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

    if (this.osTypeFilter) {
      this.andWhere({
        field: "os_type",
        operator: "=",
        value: this.osTypeFilter,
      });
    }

    if (this.osTypesFilter.length > 0) {
      this.andWhere({
        field: "os_type",
        operator: "IN",
        value: this.osTypesFilter,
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

    if (this.instanceTypeFilter) {
      this.andWhere({
        field: "instance_type",
        operator: "=",
        value: this.instanceTypeFilter,
      });
    }

    if (this.agentIdFilter) {
      this.andWhere({
        field: "agent_id",
        operator: "=",
        value: this.agentIdFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<VMDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.vmRepository.createQueryBuilder("vm");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`vm.${key} = :${key}`, { [key]: value });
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
      data: data as VMDataPoint[],
      total,
    };
  }

  /**
   * Get VM count by status
   */
  async getCountByStatus(): Promise<Record<string, number>> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("vm.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("vm.status")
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
   * Get VM count by provider
   */
  async getCountByProvider(): Promise<Record<string, number>> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("vm.provider", "provider")
      .addSelect("COUNT(*)", "count")
      .groupBy("vm.provider")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.provider] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get VM count by region
   */
  async getCountByRegion(): Promise<Record<string, number>> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("vm.region", "region")
      .addSelect("COUNT(*)", "count")
      .where("vm.region IS NOT NULL")
      .groupBy("vm.region")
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
   * Get VM count by OS type
   */
  async getCountByOSType(): Promise<Record<string, number>> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("vm.os_type", "os_type")
      .addSelect("COUNT(*)", "count")
      .where("vm.os_type IS NOT NULL")
      .groupBy("vm.os_type")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.os_type] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get total CPU cores
   */
  async getTotalCPUCores(): Promise<number> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("SUM(cpu_cores)", "total")
      .where("cpu_cores IS NOT NULL")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }

  /**
   * Get total memory in MB
   */
  async getTotalMemoryMB(): Promise<number> {
    const result = await this.vmRepository
      .createQueryBuilder("vm")
      .select("SUM(memory_mb)", "total")
      .where("memory_mb IS NOT NULL")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }
}
