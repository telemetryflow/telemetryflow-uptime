import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NetworkDeviceTagEntity } from '../entities/NetworkDeviceTag.entity';
import { DeviceTag } from '../../../domain/entities/DeviceTag';
import { IDeviceTagRepository } from '../../../domain/repositories/IDeviceTagRepository';
import { DeviceMapper } from '../mappers/DeviceMapper';

@Injectable()
export class DeviceTagRepository implements IDeviceTagRepository {
  constructor(
    @InjectRepository(NetworkDeviceTagEntity)
    private readonly repo: Repository<NetworkDeviceTagEntity>,
  ) {}

  async findByDeviceId(deviceId: string): Promise<DeviceTag[]> {
    const entities = await this.repo.find({ where: { deviceId } });
    return entities.map((e) => DeviceTag.create({ id: e.id, deviceId: e.deviceId, key: e.key, value: e.value }));
  }

  async save(tag: DeviceTag): Promise<void> {
    await this.repo.save(DeviceMapper.tagToPersistence(tag) as NetworkDeviceTagEntity);
  }

  async deleteByDeviceId(deviceId: string): Promise<void> {
    await this.repo.delete({ deviceId });
  }
}
