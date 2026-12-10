import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListServicesQuery } from "../queries";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";

@QueryHandler(ListServicesQuery)
export class ListServicesHandler implements IQueryHandler<ListServicesQuery> {
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
  ) {}

  async execute(query: ListServicesQuery): Promise<ServiceEntity[]> {
    let services = await this.serviceRepository.findAll(query.organizationId);

    // Apply filters
    if (query.type) {
      services = services.filter((s) => s.type === query.type);
    }
    if (query.status) {
      services = services.filter((s) => s.status === query.status);
    }
    if (query.namespace) {
      services = services.filter((s) => s.namespace === query.namespace);
    }
    if (query.environment) {
      services = services.filter((s) => s.environment === query.environment);
    }

    return services;
  }
}
