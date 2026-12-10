import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseTablesQuery } from "./query-clickhouse-tables.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface TableInfo {
  database: string;
  table: string;
  engine: string;
  totalRows: number;
  totalBytes: number;
  totalBytesUncompressed: number;
  partitionCount: number;
  partCount: number;
  compressionRatio: number;
}

@QueryHandler(QueryClickHouseTablesQuery)
@Injectable()
export class QueryClickHouseTablesHandler
  implements IQueryHandler<QueryClickHouseTablesQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseTablesQuery): Promise<TableInfo[]> {
    return this.metricsRepo.queryTables({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      database: query.database,
    });
  }
}
