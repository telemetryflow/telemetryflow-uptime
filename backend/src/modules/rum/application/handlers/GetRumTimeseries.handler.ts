import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetRumTimeseriesQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumTimeseriesBucket,
} from '../../domain';

@QueryHandler(GetRumTimeseriesQuery)
export class GetRumTimeseriesHandler
  implements IQueryHandler<GetRumTimeseriesQuery>
{
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(query: GetRumTimeseriesQuery): Promise<RumTimeseriesBucket[]> {
    return this.rumQueryRepository.getTimeseries(query.organizationId, {
      from: query.from,
      to: query.to,
      intervalSec: query.intervalSec,
      appId: query.appId,
    });
  }
}
