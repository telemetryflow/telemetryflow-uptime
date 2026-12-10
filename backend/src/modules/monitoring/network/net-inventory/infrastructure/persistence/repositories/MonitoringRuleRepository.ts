import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NetworkMonitoringRuleEntity } from '../entities/NetworkMonitoringRule.entity';
import { MonitoringRule } from '../../../domain/entities/MonitoringRule';
import { IMonitoringRuleRepository } from '../../../domain/repositories/IMonitoringRuleRepository';
import { DeviceMapper } from '../mappers/DeviceMapper';

@Injectable()
export class NetMonitoringRuleRepository implements IMonitoringRuleRepository {
  constructor(
    @InjectRepository(NetworkMonitoringRuleEntity)
    private readonly repo: Repository<NetworkMonitoringRuleEntity>,
  ) {}

  async findByDeviceId(deviceId: string): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({ where: { deviceId } });
    return entities.map((e) =>
      MonitoringRule.create({
        id: e.id, deviceId: e.deviceId, metric: e.metric,
        operator: e.operator, threshold: e.threshold, severity: e.severity, enabled: e.enabled,
      }),
    );
  }

  async findById(id: string): Promise<MonitoringRule | null> {
    const e = await this.repo.findOne({ where: { id } });
    if (!e) return null;
    return MonitoringRule.create({
      id: e.id, deviceId: e.deviceId, metric: e.metric,
      operator: e.operator, threshold: e.threshold, severity: e.severity, enabled: e.enabled,
    });
  }

  async save(rule: MonitoringRule): Promise<void> {
    await this.repo.save(DeviceMapper.ruleToPersistence(rule) as NetworkMonitoringRuleEntity);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async deleteByDeviceId(deviceId: string): Promise<void> {
    await this.repo.delete({ deviceId });
  }
}
