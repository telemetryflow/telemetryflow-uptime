import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { IMonitoringRuleRepository } from "../../../domain/repositories/IMonitoringRuleRepository";
import { MonitoringRule } from "../../../domain/entities/MonitoringRule";
import { DatabaseMonitoringRuleEntity } from "../entities/DatabaseMonitoringRule.entity";
import { RuleMapper } from "../mappers/RuleMapper";

@Injectable()
export class MonitoringRuleRepository implements IMonitoringRuleRepository {
  constructor(
    @InjectRepository(DatabaseMonitoringRuleEntity)
    private readonly repo: Repository<DatabaseMonitoringRuleEntity>,
  ) {}

  async findById(id: string): Promise<MonitoringRule | null> {
    const entity = await this.repo.findOne({
      where: { id, deletedAt: null as any },
    });
    return entity ? RuleMapper.toDomain(entity) : null;
  }

  async findByInstanceId(instanceId: string): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({
      where: { instanceId, deletedAt: null as any },
    });
    return entities.map((e) => RuleMapper.toDomain(e));
  }

  async findActiveByOrganization(
    organizationId: string,
  ): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({
      where: { organizationId, enabled: true, deletedAt: null as any },
    });
    return entities.map((e) => RuleMapper.toDomain(e));
  }

  async findAllActive(): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({
      where: { enabled: true, deletedAt: null as any },
    });
    return entities.map((e) => RuleMapper.toDomain(e));
  }

  async save(rule: MonitoringRule): Promise<MonitoringRule> {
    const data = RuleMapper.toEntity(rule);
    const entity = this.repo.create(data);
    const saved = await this.repo.save(entity);
    return RuleMapper.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
