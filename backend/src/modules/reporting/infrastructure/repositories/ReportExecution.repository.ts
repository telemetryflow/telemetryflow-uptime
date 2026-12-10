import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReportExecutionEntity } from '../entities';
import { ReportDefinitionEntity } from '../entities';
import {
  IReportExecutionRepository,
  FindReportExecutionsOptions,
  ReportStats,
} from '../../domain/repositories';

@Injectable()
export class ReportExecutionRepository implements IReportExecutionRepository {
  constructor(
    @InjectRepository(ReportExecutionEntity)
    private readonly repository: Repository<ReportExecutionEntity>,
    @InjectRepository(ReportDefinitionEntity)
    private readonly definitionRepository: Repository<ReportDefinitionEntity>,
  ) {}

  async findById(id: string): Promise<ReportExecutionEntity | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByDefinition(
    definitionId: string,
    options: FindReportExecutionsOptions = {},
  ): Promise<{ data: ReportExecutionEntity[]; total: number }> {
    const { page = 1, pageSize = 20, status } = options;

    const queryBuilder = this.repository
      .createQueryBuilder('execution')
      .where('execution.report_definition_id = :definitionId', {
        definitionId,
      });

    if (status) {
      queryBuilder.andWhere('execution.status = :status', { status });
    }

    const [entities, total] = await queryBuilder
      .orderBy('execution.created_at', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { data: entities, total };
  }

  async findByOrganization(
    organizationId: string,
    options: FindReportExecutionsOptions = {},
  ): Promise<{ data: ReportExecutionEntity[]; total: number }> {
    const { page = 1, pageSize = 20, status, definitionId } = options;

    const queryBuilder = this.repository
      .createQueryBuilder('execution')
      .where('execution.organization_id = :organizationId', {
        organizationId,
      });

    if (status) {
      queryBuilder.andWhere('execution.status = :status', { status });
    }

    if (definitionId) {
      queryBuilder.andWhere(
        'execution.report_definition_id = :definitionId',
        { definitionId },
      );
    }

    const [entities, total] = await queryBuilder
      .orderBy('execution.created_at', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { data: entities, total };
  }

  async save(execution: ReportExecutionEntity): Promise<void> {
    await this.repository.save(execution);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async getStats(organizationId: string): Promise<ReportStats> {
    const totalDefinitions = await this.definitionRepository.count({
      where: { organizationId },
    });

    const activeSchedules = await this.definitionRepository
      .createQueryBuilder('definition')
      .where('definition.organization_id = :organizationId', {
        organizationId,
      })
      .andWhere('definition.enabled = :enabled', { enabled: true })
      .andWhere('definition.schedule != :onDemand', { onDemand: 'on_demand' })
      .getCount();

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const last24hExecutions = await this.repository
      .createQueryBuilder('execution')
      .where('execution.organization_id = :organizationId', {
        organizationId,
      })
      .andWhere('execution.created_at >= :since', {
        since: twentyFourHoursAgo,
      })
      .getCount();

    const failedLast24h = await this.repository
      .createQueryBuilder('execution')
      .where('execution.organization_id = :organizationId', {
        organizationId,
      })
      .andWhere('execution.created_at >= :since', {
        since: twentyFourHoursAgo,
      })
      .andWhere('execution.status = :status', { status: 'failed' })
      .getCount();

    const failedRate =
      last24hExecutions > 0 ? failedLast24h / last24hExecutions : 0;

    return {
      totalDefinitions,
      activeSchedules,
      last24hExecutions,
      failedRate,
    };
  }
}
