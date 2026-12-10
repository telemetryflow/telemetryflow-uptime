import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { GetOtPurdueZonesQuery } from '../queries/GetOtPurdueZones.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtPurdueZonesResult,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(GetOtPurdueZonesQuery)
export class GetOtPurdueZonesHandler implements IQueryHandler<GetOtPurdueZonesQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: GetOtPurdueZonesQuery): Promise<OtPurdueZonesResult> {
    return this.repo.getPurdueZones(query.organizationId);
  }
}
