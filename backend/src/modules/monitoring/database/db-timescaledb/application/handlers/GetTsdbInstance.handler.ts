import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetTsdbInstanceQuery } from "../queries/GetTsdbInstance.query";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@QueryHandler(GetTsdbInstanceQuery)
export class GetTsdbInstanceHandler implements IQueryHandler<GetTsdbInstanceQuery> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(query: GetTsdbInstanceQuery): Promise<any> {
    return this.instanceRepo.findById(query.id, query.organizationId);
  }
}
