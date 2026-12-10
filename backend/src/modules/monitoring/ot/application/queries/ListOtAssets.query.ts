import { ListAssetsQuery } from '../../domain/repositories/IOtRepository';

export class ListOtAssetsQuery {
  constructor(public readonly params: ListAssetsQuery) {}
}
