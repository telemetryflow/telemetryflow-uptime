import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseQueryFingerprintQuery } from "./query-clickhouse-query-fingerprint.query";
import { ClickHouseQueriesRepository } from "../../infrastructure/persistence/repositories/clickhouse-queries.repository";

export interface FingerprintDetail {
  timestamp: string;
  queryId: string;
  queryDurationMs: number;
  readRows: number;
  readBytes: number;
  memoryUsage: number;
  peakMemoryUsage: number;
  user: string;
  clientHostname: string;
  databases: string[];
  tables: string[];
  exception: string;
  exceptionCode: number;
  normalizedQuery: string;
}

export interface FingerprintResponse {
  instanceId: string;
  fingerprint: string;
  from: string;
  to: string;
  totalCount: number;
  errorCount: number;
  samples: FingerprintDetail[];
}

@QueryHandler(QueryClickHouseQueryFingerprintQuery)
@Injectable()
export class QueryClickHouseQueryFingerprintHandler
  implements IQueryHandler<QueryClickHouseQueryFingerprintQuery>
{
  constructor(private readonly queriesRepo: ClickHouseQueriesRepository) {}

  async execute(query: QueryClickHouseQueryFingerprintQuery): Promise<FingerprintResponse> {
    const { instanceId, organizationId, fingerprint, from, to, limit } = query;

    const result = await this.queriesRepo.queryByFingerprint({
      instanceId,
      organizationId,
      fingerprint,
      from,
      to,
      limit,
    });

    return {
      instanceId,
      fingerprint,
      from: from.toISOString(),
      to: to.toISOString(),
      totalCount: result.totalCount,
      errorCount: result.errorCount,
      samples: result.samples,
    };
  }
}
