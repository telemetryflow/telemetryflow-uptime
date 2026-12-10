import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseClusterQuery } from "./query-clickhouse-cluster.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface ClusterNodeInfo {
  clusterName: string;
  shardNum: number;
  shardWeight: number;
  replicaNum: number;
  hostName: string;
  hostAddress: string;
  port: number;
  isLocal: boolean;
  user: string;
  defaultDatabase: string;
  errors_count: number;
  slowdowns_count: number;
  estimated_recovery_time: number;
}

@QueryHandler(QueryClickHouseClusterQuery)
@Injectable()
export class QueryClickHouseClusterHandler
  implements IQueryHandler<QueryClickHouseClusterQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseClusterQuery): Promise<ClusterNodeInfo[]> {
    return this.metricsRepo.queryCluster({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
    });
  }
}
