import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListInstancesQuery } from "../queries/ListInstances.query";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";

@QueryHandler(ListInstancesQuery)
export class ListInstancesHandler implements IQueryHandler<ListInstancesQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: ListInstancesQuery) {
    const result = await this.repo.findAll(
      query.orgId,
      {
        type: query.filters?.type,
        provider: query.filters?.provider,
        status: query.filters?.status,
        environment: query.filters?.environment,
        search: query.filters?.search,
        tags: query.filters?.tags,
      },
      {
        page: query.page,
        limit: query.pageSize,
        sortBy: query.sortBy,
        sortDir: query.sortDir,
      },
    );

    return {
      ...result,
      instances: result.instances.map((i) => ({
        id: i.id.value,
        name: i.name,
        displayName: i.displayName,
        type: i.type,
        host: i.host,
        port: i.port,
        databaseName: i.databaseName,
        version: i.version,
        provider: i.provider,
        region: i.region,
        environment: i.environment,
        status: i.status,
        lastSeenAt: i.lastSeenAt,
        errorCount: i.errorCount,
        agentId: i.agentId,
        tags: i.tags.map((t) => ({ key: t.key, value: t.value })),
        organizationId: i.organizationId,
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      })),
    };
  }
}
