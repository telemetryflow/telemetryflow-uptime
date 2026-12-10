import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListOtTagsQuery } from '../queries/ListOtTags.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtTagItem,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(ListOtTagsQuery)
export class ListOtTagsHandler implements IQueryHandler<ListOtTagsQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: ListOtTagsQuery): Promise<{ items: OtTagItem[]; total: number }> {
    return this.repo.listTags(query.params);
  }
}
