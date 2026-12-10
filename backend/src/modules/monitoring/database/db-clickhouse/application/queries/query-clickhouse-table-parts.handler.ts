import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseTablePartsQuery } from "./query-clickhouse-table-parts.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface TablePartInfo {
  partition: string;
  name: string;
  rows: number;
  bytesOnDisk: number;
  compressionRatio: number;
  modificationTime: string;
  isFrozen: boolean;
  minDate: string;
  maxDate: string;
}

@QueryHandler(QueryClickHouseTablePartsQuery)
@Injectable()
export class QueryClickHouseTablePartsHandler
  implements IQueryHandler<QueryClickHouseTablePartsQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseTablePartsQuery): Promise<TablePartInfo[]> {
    return this.metricsRepo.queryTableParts({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      database: query.database,
      table: query.table,
    });
  }
}
