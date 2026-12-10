import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ServiceEntity } from "./entities/Service.entity";
import { IServiceRepository } from "../../domain/repositories";

@Injectable()
export class ServiceRepository implements IServiceRepository {
  constructor(
    @InjectRepository(ServiceEntity)
    private readonly repository: Repository<ServiceEntity>,
  ) {}

  async findAll(organizationId: string): Promise<ServiceEntity[]> {
    return this.repository.find({
      where: { organizationId, deletedAt: null },
    });
  }

  async findById(id: string, organizationId: string): Promise<ServiceEntity | null> {
    return this.repository.findOne({
      where: { id, organizationId, deletedAt: null },
    });
  }

  async findByName(organizationId: string, name: string): Promise<ServiceEntity | null> {
    return this.repository.findOne({
      where: { organizationId, name, deletedAt: null },
    });
  }

  async create(service: Partial<ServiceEntity>): Promise<ServiceEntity> {
    const entity = this.repository.create(service);
    return this.repository.save(entity);
  }

  async update(id: string, service: Partial<ServiceEntity>): Promise<ServiceEntity> {
    await this.repository.update(id, service);
    return this.findById(id, service.organizationId);
  }

  async delete(id: string): Promise<void> {
    await this.repository.update(id, { deletedAt: new Date() });
  }
}
