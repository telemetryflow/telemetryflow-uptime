import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { GetNetworkPathsQuery } from "../queries/GetNetworkPathsQuery";
import { NetworkPathRepository } from "../../infrastructure/persistence/NetworkPathRepository";
import { NetworkPathEntity } from "../../infrastructure/persistence/entities/NetworkPath.entity";

@Injectable()
@QueryHandler(GetNetworkPathsQuery)
export class GetNetworkPathsHandler implements IQueryHandler<GetNetworkPathsQuery> {
  constructor(private readonly pathRepository: NetworkPathRepository) {}

  async execute(query: GetNetworkPathsQuery): Promise<NetworkPathEntity[]> {
    const paths = await this.pathRepository.findByOrganizationId(query.organizationId);

    let result = paths;
    if (query.sourceIp) {
      result = result.filter((p) => p.sourceIp === query.sourceIp);
    }
    if (query.destinationIp) {
      result = result.filter((p) => p.destinationIp === query.destinationIp);
    }

    return result;
  }
}
