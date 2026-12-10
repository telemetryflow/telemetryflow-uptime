import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryCockroachdbInstancesQuery } from "./query-cockroachdb-instances.query";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";
import { CockroachdbInstanceDetail } from "./get-cockroachdb-instance-by-id.handler";

export interface PaginatedCockroachdbInstances {
  data: CockroachdbInstanceDetail[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@QueryHandler(QueryCockroachdbInstancesQuery)
@Injectable()
export class QueryCockroachdbInstancesHandler
  implements IQueryHandler<QueryCockroachdbInstancesQuery>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(query: QueryCockroachdbInstancesQuery): Promise<PaginatedCockroachdbInstances> {
    const { organizationId, page, limit, status } = query;

    const [instances, total] = await this.instanceRepo.findByOrganization(
      organizationId,
      page,
      limit,
    );

    let data: CockroachdbInstanceDetail[] = instances.map((inst) => ({
      id: inst.id,
      name: inst.name,
      clusterId: inst.clusterId,
      description: inst.description,
      host: inst.host,
      sqlPort: inst.sqlPort,
      adminPort: inst.adminPort,
      nodes: inst.nodes,
      zoneConfigs: inst.zoneConfigs,
      version: inst.version,
      status: inst.status,
      agentId: inst.agentId,
      lastSeenAt: inst.lastSeenAt,
      metadata: inst.metadata,
      organizationId: inst.organizationId,
      workspaceId: inst.workspaceId,
      createdAt: inst.createdAt,
    }));

    if (status) {
      data = data.filter((d) => d.status === status);
    }

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
