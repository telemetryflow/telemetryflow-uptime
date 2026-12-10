import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NetworkDeviceEntity } from '../entities/NetworkDevice.entity';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import {
  INetworkDeviceRepository,
  ListDevicesFilters,
} from '../../../domain/repositories/INetworkDeviceRepository';
import { DeviceMapper } from '../mappers/DeviceMapper';

@Injectable()
export class NetworkDeviceRepository implements INetworkDeviceRepository {
  constructor(
    @InjectRepository(NetworkDeviceEntity)
    private readonly repo: Repository<NetworkDeviceEntity>,
  ) {}

  async findById(id: string, orgId: string): Promise<NetworkDevice | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId: orgId },
      relations: ['tags', 'rules'],
    });
    return entity ? DeviceMapper.toDomain(entity) : null;
  }

  async findAll(filters: ListDevicesFilters): Promise<{ items: NetworkDevice[]; total: number }> {
    const qb = this.repo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.tags', 'tags')
      .leftJoinAndSelect('d.rules', 'rules')
      .where('d.organization_id = :orgId', { orgId: filters.organizationId })
      .andWhere('d.deleted_at IS NULL');

    if (filters.type) {
      qb.andWhere('d.type = :type', { type: filters.type });
    }
    if (filters.status) {
      qb.andWhere('d.status = :status', { status: filters.status });
    }
    if (filters.site) {
      qb.andWhere('d.site = :site', { site: filters.site });
    }
    if (filters.environment) {
      qb.andWhere('d.environment = :environment', { environment: filters.environment });
    }
    if (filters.search) {
      qb.andWhere(
        '(d.name ILIKE :search OR d.ip_address ILIKE :search OR d.hostname ILIKE :search OR d.vendor ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    qb.orderBy('d.name', 'ASC');

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    qb.skip((page - 1) * limit).take(limit);

    const [entities, total] = await qb.getManyAndCount();
    return { items: entities.map(DeviceMapper.toDomain), total };
  }

  async findByIpAddress(ip: string, orgId: string): Promise<NetworkDevice | null> {
    const entity = await this.repo.findOne({
      where: { ipAddress: ip, organizationId: orgId },
      relations: ['tags', 'rules'],
    });
    return entity ? DeviceMapper.toDomain(entity) : null;
  }

  async save(device: NetworkDevice): Promise<void> {
    const data = DeviceMapper.toPersistence(device);
    const tags = device.tags.map((t) => DeviceMapper.tagToPersistence(t));
    const rules = device.rules.map((r) => DeviceMapper.ruleToPersistence(r));
    await this.repo.save({ ...data, tags, rules } as any);
  }

  async delete(id: string, orgId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId: orgId });
  }

  async countByStatus(orgId: string): Promise<Record<string, number>> {
    const rows = await this.repo
      .createQueryBuilder('d')
      .select('d.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('d.organization_id = :orgId', { orgId })
      .andWhere('d.deleted_at IS NULL')
      .groupBy('d.status')
      .getRawMany();

    return rows.reduce((acc, r) => ({ ...acc, [r.status]: parseInt(r.count, 10) }), {} as Record<string, number>);
  }

  async countByType(orgId: string): Promise<Record<string, number>> {
    const rows = await this.repo
      .createQueryBuilder('d')
      .select('d.type', 'type')
      .addSelect('COUNT(*)', 'count')
      .where('d.organization_id = :orgId', { orgId })
      .andWhere('d.deleted_at IS NULL')
      .groupBy('d.type')
      .getRawMany();

    return rows.reduce((acc, r) => ({ ...acc, [r.type]: parseInt(r.count, 10) }), {} as Record<string, number>);
  }
}
