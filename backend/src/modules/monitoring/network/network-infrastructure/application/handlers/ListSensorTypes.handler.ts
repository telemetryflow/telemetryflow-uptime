import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { ListSensorTypesQuery } from '../queries/ListSensorTypes.query';
import { listSensorTypes } from '../../domain/services/SensorTypeCatalog';
import { SensorTypeListResponse } from '../../presentation/dto/response.dto';

@QueryHandler(ListSensorTypesQuery)
export class ListSensorTypesHandler implements IQueryHandler<ListSensorTypesQuery> {
  async execute(query: ListSensorTypesQuery): Promise<SensorTypeListResponse> {
    const items = listSensorTypes({ protocol: query.protocol, category: query.category });
    return { items };
  }
}
