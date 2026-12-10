import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { MssqlMonitoringRuleEntity } from "../../../domain/entities/mssql-monitoring-rule.entity";
import { IMonitoringRuleRepository } from "../../../domain/repositories/index";

@Injectable()
export class TypeormMonitoringRuleRepository implements IMonitoringRuleRepository {
  constructor(
    @InjectRepository(MssqlMonitoringRuleEntity)
    private readonly repo: Repository<MssqlMonitoringRuleEntity>,
  ) {}

  async findById(id: string, organizationId: string): Promise<MssqlMonitoringRuleEntity | null> {
    return this.repo.findOne({ where: { id, organizationId } } as any);
  }

  async findByInstanceId(instanceId: string, organizationId: string): Promise<MssqlMonitoringRuleEntity[]> {
    return this.repo.find({
      where: { instanceId, organizationId } as any,
      order: { createdAt: "DESC" },
    });
  }

  async findActiveByOrganization(organizationId: string): Promise<MssqlMonitoringRuleEntity[]> {
    return this.repo.find({
      where: { organizationId, enabled: true } as any,
    });
  }

  async save(rule: Partial<MssqlMonitoringRuleEntity>): Promise<MssqlMonitoringRuleEntity> {
    return this.repo.save(rule as MssqlMonitoringRuleEntity);
  }

  async delete(id: string, organizationId: string): Promise<boolean> {
    const result = await this.repo.delete({ id, organizationId } as any);
    return (result.affected ?? 0) > 0;
  }
}
