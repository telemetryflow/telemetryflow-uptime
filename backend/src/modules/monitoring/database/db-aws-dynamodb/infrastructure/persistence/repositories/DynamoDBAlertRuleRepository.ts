import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { DynamoDBAlertRuleEntity } from '../entities/DynamoDBAlertRule.entity';
import { DynamoDBAlertRuleMapper } from '../mappers/DynamoDBAlertRuleMapper';
import { IDynamoDBAlertRuleRepository } from '../../../domain/repositories/IDynamoDBAlertRuleRepository';
import { DynamoDBAlertRule } from '../../../domain/entities/DynamoDBAlertRule';

@Injectable()
export class DynamoDBAlertRuleRepositoryImpl implements IDynamoDBAlertRuleRepository {
  constructor(
    @InjectRepository(DynamoDBAlertRuleEntity)
    private readonly repo: Repository<DynamoDBAlertRuleEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<DynamoDBAlertRule | null> {
    const entity = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return DynamoDBAlertRuleMapper.toDomain(entity);
  }

  async findByTable(tableId: string, organizationId: string): Promise<DynamoDBAlertRule[]> {
    const entities = await this.repo.find({
      where: { tableId, organizationId, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
    return entities.map((e) => DynamoDBAlertRuleMapper.toDomain(e));
  }

  async findActiveRules(organizationId: string): Promise<DynamoDBAlertRule[]> {
    const entities = await this.repo.find({
      where: { organizationId, enabled: true, deletedAt: IsNull() },
      order: { createdAt: 'ASC' },
    });
    return entities.map((e) => DynamoDBAlertRuleMapper.toDomain(e));
  }

  async save(rule: DynamoDBAlertRule): Promise<DynamoDBAlertRule> {
    const data = DynamoDBAlertRuleMapper.toEntity(rule);
    const entity = this.repo.create(data as DynamoDBAlertRuleEntity);
    const saved = await this.repo.save(entity);
    return DynamoDBAlertRuleMapper.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.update(id, { deletedAt: new Date() });
  }
}
