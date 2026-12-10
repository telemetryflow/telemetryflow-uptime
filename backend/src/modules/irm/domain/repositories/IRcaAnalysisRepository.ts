import { RcaAnalysis } from "../aggregates/RcaAnalysis";

export const RCA_ANALYSIS_REPOSITORY = Symbol("RCA_ANALYSIS_REPOSITORY");

export interface FindRcaAnalysesOptions {
  page?: number;
  pageSize?: number;
}

export interface IRcaAnalysisRepository {
  findById(id: string): Promise<RcaAnalysis | null>;
  /** Latest RCA analysis (any status) for an incident, newest first. */
  findByIncidentId(incidentId: string): Promise<RcaAnalysis | null>;
  /** Latest RCA for an alert fingerprint (dedupe key), newest first. */
  findByFingerprint(
    organizationId: string,
    fingerprint: string,
  ): Promise<RcaAnalysis | null>;
  /** Completed RCA analyses for an organization, newest first, paged. */
  findCompletedByOrganization(
    organizationId: string,
    options?: FindRcaAnalysesOptions,
  ): Promise<{ items: RcaAnalysis[]; total: number }>;
  save(rcaAnalysis: RcaAnalysis): Promise<void>;
}
