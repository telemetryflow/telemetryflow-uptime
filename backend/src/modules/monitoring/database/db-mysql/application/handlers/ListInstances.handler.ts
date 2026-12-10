import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { ListInstancesQuery } from '../queries/ListInstances.query';
import { DatabaseInstanceRepository } from '../../infrastructure/persistence/repositories/DatabaseInstanceRepository';

@QueryHandler(ListInstancesQuery)
export class ListInstancesHandler implements IQueryHandler<ListInstancesQuery> {
  constructor(private readonly instanceRepo: DatabaseInstanceRepository) {}

  async execute(query: ListInstancesQuery) {
    return this.instanceRepo.findAll(query.organizationId, {
      status: query.status,
      type: query.type,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    });
  }
}
