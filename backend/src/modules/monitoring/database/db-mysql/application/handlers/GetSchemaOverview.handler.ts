import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { GetSchemaOverviewQuery } from '../queries/GetSchemaOverview.query';
import { SchemaMonitoringService } from '../services/SchemaMonitoring.service';

@QueryHandler(GetSchemaOverviewQuery)
export class GetSchemaOverviewHandler implements IQueryHandler<GetSchemaOverviewQuery> {
  constructor(private readonly schemaService: SchemaMonitoringService) {}

  async execute(query: GetSchemaOverviewQuery) {
    return this.schemaService.getSchemaOverview(query.instanceId);
  }
}
