import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { GetOtTagValuesQuery } from '../queries/GetOtTagValues.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtTagValuePoint,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(GetOtTagValuesQuery)
export class GetOtTagValuesHandler implements IQueryHandler<GetOtTagValuesQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: GetOtTagValuesQuery): Promise<{ points: OtTagValuePoint[] }> {
    return this.repo.getTagValues(query.params);
  }
}
