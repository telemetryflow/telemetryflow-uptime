import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { QueryCockroachdbQueryFingerprintQuery } from "./query-cockroachdb-query-fingerprint.query";
import { CockroachdbQueriesRepository } from "../../infrastructure/persistence/repositories/cockroachdb-queries.repository";
import { QueryFingerprint } from "../../domain/repositories/ICockroachdbQueriesRepository";

export interface CockroachdbQueryFingerprintResponse {
  instanceId: string;
  fingerprintId: string;
  from: string;
  to: string;
  detail: QueryFingerprint;
}

@QueryHandler(QueryCockroachdbQueryFingerprintQuery)
@Injectable()
export class QueryCockroachdbQueryFingerprintHandler
  implements IQueryHandler<QueryCockroachdbQueryFingerprintQuery>
{
  constructor(private readonly queriesRepo: CockroachdbQueriesRepository) {}

  async execute(query: QueryCockroachdbQueryFingerprintQuery): Promise<CockroachdbQueryFingerprintResponse> {
    const { instanceId, organizationId, fingerprintId, from, to } = query;

    const detail = await this.queriesRepo.queryStatementDetail(
      organizationId,
      instanceId,
      fingerprintId,
      from,
      to,
    );

    if (!detail) {
      throw new NotFoundException(
        `Query fingerprint "${fingerprintId}" not found for instance "${instanceId}"`,
      );
    }

    return {
      instanceId,
      fingerprintId,
      from: from.toISOString(),
      to: to.toISOString(),
      detail,
    };
  }
}
