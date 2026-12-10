import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetRetentionPoliciesQuery } from "../queries/GetRetentionPolicies.query";
import { TsdbMetricsRepository } from "../../infrastructure/persistence/repositories/TsdbMetricsRepository";

@QueryHandler(GetRetentionPoliciesQuery)
export class GetRetentionPoliciesHandler implements IQueryHandler<GetRetentionPoliciesQuery> {
  constructor(private readonly metricsRepo: TsdbMetricsRepository) {}

  async execute(query: GetRetentionPoliciesQuery): Promise<any> {
    const policies = await this.metricsRepo.queryRetentionPolicies(query.instanceId, query.organizationId);
    return { retentionPolicies: policies };
  }
}
