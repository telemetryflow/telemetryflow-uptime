import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import {
  GetSupportedTypesQuery,
  GetSupportedProvidersQuery,
} from "../queries/GetSupportedTypes.query";
import { TypeMetadataRegistryService } from "../services/TypeMetadataRegistry.service";

@QueryHandler(GetSupportedTypesQuery)
export class GetSupportedTypesHandler implements IQueryHandler<GetSupportedTypesQuery> {
  constructor(private readonly registry: TypeMetadataRegistryService) {}

  async execute() {
    return this.registry.getAllTypes();
  }
}

@QueryHandler(GetSupportedProvidersQuery)
export class GetSupportedProvidersHandler implements IQueryHandler<GetSupportedProvidersQuery> {
  constructor(private readonly registry: TypeMetadataRegistryService) {}

  async execute() {
    return this.registry.getAllProviders();
  }
}
