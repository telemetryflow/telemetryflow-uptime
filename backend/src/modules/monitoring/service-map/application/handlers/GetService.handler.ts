import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetServiceQuery } from "../queries";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";

@QueryHandler(GetServiceQuery)
export class GetServiceHandler implements IQueryHandler<GetServiceQuery> {
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
  ) {}

  async execute(query: GetServiceQuery): Promise<ServiceEntity> {
    const service = await this.serviceRepository.findById(
      query.id,
      query.organizationId,
    );

    if (!service) {
      throw new NotFoundException("Service not found");
    }

    return service;
  }
}
