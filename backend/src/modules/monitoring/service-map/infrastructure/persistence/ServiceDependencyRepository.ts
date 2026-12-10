import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ServiceDependencyEntity } from "./entities/ServiceDependency.entity";
import { IServiceDependencyRepository } from "../../domain/repositories";

@Injectable()
export class ServiceDependencyRepository implements IServiceDependencyRepository {
  constructor(
    @InjectRepository(ServiceDependencyEntity)
    private readonly repository: Repository<ServiceDependencyEntity>,
  ) {}

  async findAll(organizationId: string): Promise<ServiceDependencyEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async findByServiceId(serviceId: string): Promise<ServiceDependencyEntity[]> {
    return this.repository.find({
      where: [
        { sourceServiceId: serviceId, deletedAt: null },
        { targetServiceId: serviceId, deletedAt: null },
      ],
    });
  }

  async create(dependency: Partial<ServiceDependencyEntity>): Promise<ServiceDependencyEntity> {
    const entity = this.repository.create(dependency);
    return this.repository.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repository.update(id, { deletedAt: new Date() });
  }
}
