import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseDictionariesQuery } from "./query-clickhouse-dictionaries.query";
import { ClickHouseMetricsRepository } from "../../infrastructure/persistence/repositories/clickhouse-metrics.repository";

export interface DictionaryInfo {
  database: string;
  name: string;
  status: string;
  origin: string;
  type: string;
  key: string;
  attribute_names: string[];
  attribute_types: string[];
  bytesAllocated: number;
  queryCount: number;
  hitRate: number;
  foundRate: number;
  elementCount: number;
  loadFactor: number;
  loadingStartEpochMs: number;
  lastSuccessfulUpdateTime: string;
  lastException: string;
  lastExceptionTime: string;
}

@QueryHandler(QueryClickHouseDictionariesQuery)
@Injectable()
export class QueryClickHouseDictionariesHandler
  implements IQueryHandler<QueryClickHouseDictionariesQuery>
{
  constructor(private readonly metricsRepo: ClickHouseMetricsRepository) {}

  async execute(query: QueryClickHouseDictionariesQuery): Promise<DictionaryInfo[]> {
    return this.metricsRepo.queryDictionaries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
    });
  }
}
