import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseReplicationQuery } from "./query-clickhouse-replication.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface ReplicationInfo {
  database: string;
  table: string;
  isLeader: boolean;
  isReadonly: boolean;
  isSessionExpired: boolean;
  futurePartsCount: number;
  partsToCheckCount: number;
  zookeeperPath: string;
  replicaName: string;
  replicaPath: string;
  columnsVersion: number;
  queueSize: number;
  inserts_in_queue: number;
  merges_in_queue: number;
  logMaxIndex: number;
  logPointer: number;
  lastQueueUpdateMs: number;
  absoluteDelay: number;
  totalReplicas: number;
  activeReplicas: number;
}

@QueryHandler(QueryClickHouseReplicationQuery)
@Injectable()
export class QueryClickHouseReplicationHandler
  implements IQueryHandler<QueryClickHouseReplicationQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseReplicationQuery): Promise<ReplicationInfo[]> {
    return this.metricsRepo.queryReplication({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
    });
  }
}
