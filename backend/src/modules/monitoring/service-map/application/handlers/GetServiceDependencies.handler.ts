import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetServiceDependenciesQuery } from "../queries";
import {
  SERVICE_DEPENDENCY_REPOSITORY,
  IServiceDependencyRepository,
} from "../../domain/repositories";
import { ServiceDependencyEntity } from "../../infrastructure/persistence/entities/ServiceDependency.entity";

@QueryHandler(GetServiceDependenciesQuery)
export class GetServiceDependenciesHandler
  implements IQueryHandler<GetServiceDependenciesQuery>
{
  constructor(
    @Inject(SERVICE_DEPENDENCY_REPOSITORY)
    private readonly serviceDependencyRepository: IServiceDependencyRepository,
  ) {}

  async execute(
    query: GetServiceDependenciesQuery,
  ): Promise<ServiceDependencyEntity[]> {
    return this.serviceDependencyRepository.findByServiceId(query.serviceId);
  }
}
