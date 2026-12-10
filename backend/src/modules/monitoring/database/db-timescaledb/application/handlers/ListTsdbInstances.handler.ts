import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { ListTsdbInstancesQuery } from "../queries/ListTsdbInstances.query";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@QueryHandler(ListTsdbInstancesQuery)
export class ListTsdbInstancesHandler implements IQueryHandler<ListTsdbInstancesQuery> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(query: ListTsdbInstancesQuery): Promise<any> {
    const result = await this.instanceRepo.findAll(query.organizationId, {
      page: query.page,
      pageSize: query.limit,
      status: query.status,
      search: query.search,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return {
      instances: result.instances,
      total: result.total,
      page: query.page || 1,
      limit: query.limit || 20,
    };
  }
}
