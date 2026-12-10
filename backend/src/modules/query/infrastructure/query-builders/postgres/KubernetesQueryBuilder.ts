import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  PostgresQueryBuilder,
  PostgresQueryResult,
} from "./PostgresQueryBuilder";
import { KubernetesPodEntity } from "@/modules/monitoring/kubernetes/infrastructure/persistence/entities/KubernetesPod.entity";

/**
 * Kubernetes Query Filter
 */
export interface KubernetesQueryFilter {
  clusterId?: string;
  clusterName?: string;
  namespace?: string;
  podName?: string;
  phase?: string;
  phases?: string[];
  nodeName?: string;
  labels?: Record<string, string>;
}

/**
 * Kubernetes Pod Data Point
 */
export interface KubernetesPodDataPoint {
  id: string;
  clusterId: string;
  clusterName?: string;
  namespace: string;
  name: string;
  phase: string;
  nodeName?: string;
  containerCount: number;
  restartCount: number;
  cpuRequest?: string;
  memoryRequest?: string;
  cpuLimit?: string;
  memoryLimit?: string;
  labels?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Kubernetes Query Builder
 * Specialized builder for Kubernetes pods table in PostgreSQL
 */
@Injectable()
export class KubernetesQueryBuilder extends PostgresQueryBuilder<KubernetesPodDataPoint> {
  private clusterIdFilter: string | null = null;
  private clusterNameFilter: string | null = null;
  private namespaceFilter: string | null = null;
  private podNameFilter: string | null = null;
  private phaseFilter: string | null = null;
  private phasesFilter: string[] = [];
  private nodeNameFilter: string | null = null;
  private labelsFilter: Record<string, string> = {};

  constructor(
    @InjectRepository(KubernetesPodEntity)
    private readonly podRepository: Repository<KubernetesPodEntity>,
  ) {
    super("k8s_pods");
  }

  /**
   * Apply Kubernetes-specific filter
   */
  applyFilter(filter: KubernetesQueryFilter): this {
    if (filter.clusterId) {
      this.clusterIdFilter = filter.clusterId;
    }
    if (filter.clusterName) {
      this.clusterNameFilter = filter.clusterName;
    }
    if (filter.namespace) {
      this.namespaceFilter = filter.namespace;
    }
    if (filter.podName) {
      this.podNameFilter = filter.podName;
    }
    if (filter.phase) {
      this.phaseFilter = filter.phase;
    }
    if (filter.phases && filter.phases.length > 0) {
      this.phasesFilter = filter.phases;
    }
    if (filter.nodeName) {
      this.nodeNameFilter = filter.nodeName;
    }
    if (filter.labels) {
      this.labelsFilter = filter.labels;
    }
    return this;
  }

  /**
   * Filter by cluster ID
   */
  clusterId(clusterId: string): this {
    this.clusterIdFilter = clusterId;
    return this;
  }

  /**
   * Filter by cluster name
   */
  clusterName(clusterName: string): this {
    this.clusterNameFilter = clusterName;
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
   * Filter by pod name
   */
  podName(podName: string): this {
    this.podNameFilter = podName;
    return this;
  }

  /**
   * Filter by phase
   */
  phase(phase: string): this {
    this.phaseFilter = phase;
    return this;
  }

  /**
   * Filter by node name
   */
  nodeName(nodeName: string): this {
    this.nodeNameFilter = nodeName;
    return this;
  }

  /**
   * Override build to add Kubernetes-specific conditions
   */
  build(): { sql: string; params: Record<string, unknown> } {
    // Add Kubernetes-specific WHERE conditions
    if (this.clusterIdFilter) {
      this.andWhere({
        field: "cluster_id",
        operator: "=",
        value: this.clusterIdFilter,
      });
    }

    if (this.clusterNameFilter) {
      this.andWhere({
        field: "cluster_name",
        operator: "LIKE",
        value: this.clusterNameFilter,
      });
    }

    if (this.namespaceFilter) {
      this.andWhere({
        field: "namespace",
        operator: "=",
        value: this.namespaceFilter,
      });
    }

    if (this.podNameFilter) {
      this.andWhere({
        field: "name",
        operator: "LIKE",
        value: this.podNameFilter,
      });
    }

    if (this.phaseFilter) {
      this.andWhere({
        field: "phase",
        operator: "=",
        value: this.phaseFilter,
      });
    }

    if (this.phasesFilter.length > 0) {
      this.andWhere({
        field: "phase",
        operator: "IN",
        value: this.phasesFilter,
      });
    }

    if (this.nodeNameFilter) {
      this.andWhere({
        field: "node_name",
        operator: "LIKE",
        value: this.nodeNameFilter,
      });
    }

    return super.build();
  }

  /**
   * Execute the query using TypeORM repository
   */
  async execute(): Promise<PostgresQueryResult<KubernetesPodDataPoint>> {
    const { sql, params } = this.build();

    // Use TypeORM query builder for execution
    const queryBuilder = this.podRepository.createQueryBuilder("pod");

    // Apply WHERE conditions from params
    Object.entries(params).forEach(([key, value]) => {
      queryBuilder.andWhere(`pod.${key} = :${key}`, { [key]: value });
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
      data: data as unknown as KubernetesPodDataPoint[],
      total,
    };
  }

  /**
   * Get pod count by phase
   */
  async getCountByPhase(): Promise<Record<string, number>> {
    const result = await this.podRepository
      .createQueryBuilder("pod")
      .select("pod.phase", "phase")
      .addSelect("COUNT(*)", "count")
      .groupBy("pod.phase")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.phase] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get pod count by namespace
   */
  async getCountByNamespace(): Promise<Record<string, number>> {
    const result = await this.podRepository
      .createQueryBuilder("pod")
      .select("pod.namespace", "namespace")
      .addSelect("COUNT(*)", "count")
      .groupBy("pod.namespace")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.namespace] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get pod count by cluster
   */
  async getCountByCluster(): Promise<Record<string, number>> {
    const result = await this.podRepository
      .createQueryBuilder("pod")
      .select("pod.cluster_id", "cluster_id")
      .addSelect("COUNT(*)", "count")
      .groupBy("pod.cluster_id")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.cluster_id] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get pod count by node
   */
  async getCountByNode(): Promise<Record<string, number>> {
    const result = await this.podRepository
      .createQueryBuilder("pod")
      .select("pod.node_name", "node_name")
      .addSelect("COUNT(*)", "count")
      .where("pod.node_name IS NOT NULL")
      .groupBy("pod.node_name")
      .getRawMany();

    return result.reduce(
      (acc, row) => {
        acc[row.node_name] = parseInt(row.count, 10);
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  /**
   * Get total restart count
   */
  async getTotalRestarts(): Promise<number> {
    const result = await this.podRepository
      .createQueryBuilder("pod")
      .select("SUM(restart_count)", "total")
      .getRawOne();

    return parseInt(result?.total || "0", 10);
  }

  /**
   * Get pods with high restart count
   */
  async getPodsWithHighRestarts(
    threshold: number = 5,
  ): Promise<KubernetesPodDataPoint[]> {
    const queryBuilder = this.podRepository
      .createQueryBuilder("pod")
      .where("pod.restart_count >= :threshold", { threshold })
      .orderBy("pod.restart_count", "DESC")
      .limit(100);

    const data = await queryBuilder.getMany();
    return data as unknown as KubernetesPodDataPoint[];
  }
}
