import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, Like } from "typeorm";
import { VirtualMachine } from "../../domain/aggregates";
import { VMId } from "../../domain/value-objects";
import {
  IVMRepository,
  VMFilter,
  VMPagination,
  VMListResult,
} from "../../domain/repositories";
import { VirtualMachineEntity } from "./entities";
import { VMMapper } from "./VMMapper";

@Injectable()
export class VMRepository implements IVMRepository {
  constructor(
    @InjectRepository(VirtualMachineEntity)
    private readonly repository: Repository<VirtualMachineEntity>,
  ) {}

  async findById(id: VMId): Promise<VirtualMachine | null> {
    const entity = await this.repository.findOne({
      where: { id: id.getValue(), deletedAt: IsNull() },
    });

    if (!entity) return null;
    return VMMapper.toDomain(entity);
  }

  async findByName(
    name: string,
    organizationId: string,
  ): Promise<VirtualMachine | null> {
    const entity = await this.repository.findOne({
      where: { name, organizationId, deletedAt: IsNull() },
    });

    if (!entity) return null;
    return VMMapper.toDomain(entity);
  }

  async findAll(
    filter: VMFilter,
    pagination: VMPagination,
  ): Promise<VMListResult> {
    const where: Record<string, unknown> = { deletedAt: IsNull() };

    if (filter.organizationId) where.organizationId = filter.organizationId;
    if (filter.workspaceId) where.workspaceId = filter.workspaceId;
    if (filter.tenantId) where.tenantId = filter.tenantId;
    if (filter.provider) where.provider = filter.provider;
    if (filter.status) where.status = filter.status;
    if (filter.osType) where.osType = filter.osType;
    if (filter.name) where.name = Like(`%${filter.name}%`);

    const [entities, total] = await this.repository.findAndCount({
      where,
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
      order: { createdAt: "DESC" },
    });

    return {
      vms: entities.map((e) => VMMapper.toDomain(e)),
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    };
  }

  async save(vm: VirtualMachine): Promise<void> {
    const entity = VMMapper.toEntity(vm);
    await this.repository.save(entity);
  }

  async delete(id: VMId): Promise<void> {
    await this.repository.delete({ id: id.getValue() });
  }

  async softDelete(id: VMId): Promise<void> {
    await this.repository.softDelete({ id: id.getValue() });
  }
}
