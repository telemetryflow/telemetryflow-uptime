import { ReportDefinition } from '../aggregates/ReportDefinition';

export const REPORT_DEFINITION_REPOSITORY = Symbol(
  'REPORT_DEFINITION_REPOSITORY',
);

export interface FindReportDefinitionsOptions {
  page?: number;
  pageSize?: number;
  type?: string;
  schedule?: string;
  enabled?: boolean;
  search?: string;
}

export interface IReportDefinitionRepository {
  findById(id: string): Promise<ReportDefinition | null>;
  findByOrganization(
    organizationId: string,
    options?: FindReportDefinitionsOptions,
  ): Promise<{ data: ReportDefinition[]; total: number }>;
  findEnabledBySchedule(schedule: string): Promise<ReportDefinition[]>;
  save(definition: ReportDefinition): Promise<void>;
  delete(id: string): Promise<void>;
  existsByName(
    organizationId: string,
    name: string,
    excludeId?: string,
  ): Promise<boolean>;
}
