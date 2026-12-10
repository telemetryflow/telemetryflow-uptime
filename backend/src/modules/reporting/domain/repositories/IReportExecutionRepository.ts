import { ReportExecutionEntity } from '../../infrastructure/entities';

export const REPORT_EXECUTION_REPOSITORY = Symbol(
  'REPORT_EXECUTION_REPOSITORY',
);

export interface FindReportExecutionsOptions {
  page?: number;
  pageSize?: number;
  status?: string;
  definitionId?: string;
}

export interface ReportStats {
  totalDefinitions: number;
  activeSchedules: number;
  last24hExecutions: number;
  failedRate: number;
}

export interface IReportExecutionRepository {
  findById(id: string): Promise<ReportExecutionEntity | null>;
  findByDefinition(
    definitionId: string,
    options?: FindReportExecutionsOptions,
  ): Promise<{ data: ReportExecutionEntity[]; total: number }>;
  findByOrganization(
    organizationId: string,
    options?: FindReportExecutionsOptions,
  ): Promise<{ data: ReportExecutionEntity[]; total: number }>;
  save(execution: ReportExecutionEntity): Promise<void>;
  delete(id: string): Promise<void>;
  getStats(organizationId: string): Promise<ReportStats>;
}
