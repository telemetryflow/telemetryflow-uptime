import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListAtlasConnectionsQuery } from "./list-atlas-connections.query";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasConnectionEntity } from "../../domain/entities/atlas-connection.entity";

export interface ListAtlasConnectionsResult {
  items: AtlasConnectionEntity[];
  total: number;
  page: number;
  limit: number;
}

@QueryHandler(ListAtlasConnectionsQuery)
export class ListAtlasConnectionsHandler
  implements IQueryHandler<ListAtlasConnectionsQuery, ListAtlasConnectionsResult>
{
  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
  ) {}

  async execute(query: ListAtlasConnectionsQuery): Promise<ListAtlasConnectionsResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { items, total } = await this.connectionRepo.findPaginated(
      query.orgId,
      page,
      limit,
    );

    return { items, total, page, limit };
  }
}
