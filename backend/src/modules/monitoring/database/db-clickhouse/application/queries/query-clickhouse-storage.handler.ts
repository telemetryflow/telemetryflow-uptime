import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseStorageQuery } from "./query-clickhouse-storage.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface StorageInfo {
  diskName: string;
  path: string;
  freeBytes: number;
  totalBytes: number;
  keepFreeBytes: number;
  type: string;
}

export interface DiskSpaceSummary {
  disks: StorageInfo[];
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usagePercent: number;
}

@QueryHandler(QueryClickHouseStorageQuery)
@Injectable()
export class QueryClickHouseStorageHandler
  implements IQueryHandler<QueryClickHouseStorageQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseStorageQuery): Promise<DiskSpaceSummary> {
    return this.metricsRepo.queryStorage({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
    });
  }
}
