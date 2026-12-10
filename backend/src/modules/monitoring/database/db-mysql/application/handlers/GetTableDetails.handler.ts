import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetTableDetailsQuery } from '../queries/GetTableDetails.query';
import { SchemaMonitoringService } from '../services/SchemaMonitoring.service';

@QueryHandler(GetTableDetailsQuery)
export class GetTableDetailsHandler implements IQueryHandler<GetTableDetailsQuery> {
  constructor(private readonly schemaService: SchemaMonitoringService) {}

  async execute(query: GetTableDetailsQuery) {
    return this.schemaService.getTableDetails(query.instanceId, query.database, query.table);
  }
}
