import { Incident, IncidentStatus } from "../aggregates/Incident";

export const INCIDENT_REPOSITORY = Symbol("INCIDENT_REPOSITORY");

export interface FindIncidentsOptions {
  page?: number;
  pageSize?: number;
  status?: IncidentStatus | IncidentStatus[];
  severity?: string;
}

export interface IIncidentRepository {
  findById(id: string): Promise<Incident | null>;
  /** The open/acknowledged incident for a correlation key, if one exists (for dedup). */
  findOpenByCorrelationKey(
    organizationId: string,
    correlationKey: string,
  ): Promise<Incident | null>;
  findByOrganization(
    organizationId: string,
    options?: FindIncidentsOptions,
  ): Promise<{ items: Incident[]; total: number }>;
  countByStatus(
    organizationId: string,
  ): Promise<Record<IncidentStatus, number>>;
  save(incident: Incident): Promise<void>;
}
