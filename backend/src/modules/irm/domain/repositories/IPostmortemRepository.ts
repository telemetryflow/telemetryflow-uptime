import {
  Postmortem,
  PostmortemStatus,
} from "../aggregates/Postmortem";

export const POSTMORTEM_REPOSITORY = Symbol("POSTMORTEM_REPOSITORY");

export interface FindPostmortemsOptions {
  page?: number;
  pageSize?: number;
  status?: PostmortemStatus | PostmortemStatus[];
}

export interface IPostmortemRepository {
  findById(id: string): Promise<Postmortem | null>;
  findByIncidentId(incidentId: string): Promise<Postmortem | null>;
  /** Non-deleted postmortems whose incident_id is in the list (any status).
   *  Used by auto-draft THEME dedup — one postmortem per alert theme. */
  findByIncidentIds(incidentIds: string[]): Promise<Postmortem[]>;
  findByOrganization(
    organizationId: string,
    options?: FindPostmortemsOptions,
  ): Promise<{ items: Postmortem[]; total: number }>;
  save(postmortem: Postmortem): Promise<void>;
  /** Soft-delete the postmortem with the given id. */
  delete(id: string): Promise<void>;
}
