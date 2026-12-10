import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetInstanceQuery } from '../queries/GetInstance.query';
import { DatabaseInstanceRepository } from '../../infrastructure/persistence/repositories/DatabaseInstanceRepository';

@QueryHandler(GetInstanceQuery)
export class GetInstanceHandler implements IQueryHandler<GetInstanceQuery> {
  constructor(private readonly instanceRepo: DatabaseInstanceRepository) {}

  async execute(query: GetInstanceQuery) {
    return this.instanceRepo.findById(query.instanceId, query.organizationId);
  }
}
