import { ServiceEntity } from "../../infrastructure/persistence/entities/Service.entity";

export const SERVICE_REPOSITORY = Symbol("SERVICE_REPOSITORY");

export interface IServiceRepository {
  findById(id: string, organizationId: string): Promise<ServiceEntity | null>;
  findAll(organizationId: string): Promise<ServiceEntity[]>;
  findByName(organizationId: string, name: string): Promise<ServiceEntity | null>;
  create(entity: Partial<ServiceEntity>): Promise<ServiceEntity>;
  update(id: string, data: Partial<ServiceEntity>): Promise<ServiceEntity>;
  delete(id: string): Promise<void>;
}
