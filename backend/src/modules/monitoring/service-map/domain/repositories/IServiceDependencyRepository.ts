import { ServiceDependencyEntity } from "../../infrastructure/persistence/entities/ServiceDependency.entity";

export const SERVICE_DEPENDENCY_REPOSITORY = Symbol("SERVICE_DEPENDENCY_REPOSITORY");

export interface IServiceDependencyRepository {
  findByServiceId(serviceId: string): Promise<ServiceDependencyEntity[]>;
  findAll(organizationId: string): Promise<ServiceDependencyEntity[]>;
  create(entity: Partial<ServiceDependencyEntity>): Promise<ServiceDependencyEntity>;
  delete(id: string): Promise<void>;
}
