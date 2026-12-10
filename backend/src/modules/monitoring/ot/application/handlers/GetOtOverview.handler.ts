import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { GetOtOverviewQuery } from '../queries/GetOtOverview.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtOverview,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(GetOtOverviewQuery)
export class GetOtOverviewHandler implements IQueryHandler<GetOtOverviewQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: GetOtOverviewQuery): Promise<OtOverview> {
    return this.repo.getOverview(query.organizationId);
  }
}
