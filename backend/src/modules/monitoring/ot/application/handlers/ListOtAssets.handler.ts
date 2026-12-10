import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';

import { ListOtAssetsQuery } from '../queries/ListOtAssets.query';
import {
  OT_REPOSITORY,
  IOtRepository,
  OtAssetItem,
} from '../../domain/repositories/IOtRepository';

@QueryHandler(ListOtAssetsQuery)
export class ListOtAssetsHandler implements IQueryHandler<ListOtAssetsQuery> {
  constructor(
    @Inject(OT_REPOSITORY)
    private readonly repo: IOtRepository,
  ) {}

  execute(query: ListOtAssetsQuery): Promise<{ items: OtAssetItem[]; total: number }> {
    return this.repo.listAssets(query.params);
  }
}
