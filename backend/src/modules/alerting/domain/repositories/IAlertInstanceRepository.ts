import {
  AlertInstance,
  AlertInstanceStatus,
} from "../aggregates/AlertInstance";

export const ALERT_INSTANCE_REPOSITORY = Symbol("ALERT_INSTANCE_REPOSITORY");

export interface FindAlertInstancesOptions {
  page?: number;
  pageSize?: number;
  status?: AlertInstanceStatus | AlertInstanceStatus[];
  severity?: string;
  alertRuleId?: string;
  startDate?: Date;
  endDate?: Date;
  /** Filter instances whose labels.graphId matches (for chart overlays). */
  graphId?: string;
}

export interface IAlertInstanceRepository {
  findById(id: string): Promise<AlertInstance | null>;
  findByFingerprint(fingerprint: string): Promise<AlertInstance | null>;
  /**
   * Sibling instances of one alert THEME (same rule + fingerprint) resolved
   * since `since` — used by postmortem auto-draft theme dedup so a wave of
   * identical alerts produces exactly ONE postmortem.
   */
  findSiblingsByFingerprint(
    alertRuleId: string,
    fingerprint: string,
    since: Date,
  ): Promise<AlertInstance[]>;
  findActiveByAlertRule(alertRuleId: string): Promise<AlertInstance[]>;
  findByOrganization(
    organizationId: string,
    options?: FindAlertInstancesOptions,
  ): Promise<{ items: AlertInstance[]; total: number }>;
  findActiveByOrganization(organizationId: string): Promise<AlertInstance[]>;
  findByOrganizationAndDateRange(
    organizationId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AlertInstance[]>;
  save(alertInstance: AlertInstance): Promise<void>;
  delete(id: string): Promise<void>;
  countByStatus(
    organizationId: string,
  ): Promise<Record<AlertInstanceStatus, number>>;
  /**
   * Find alert instances whose snapshot artifact is present and was generated
   * before the given cutoff. Used by the rolling snapshot cleanup scheduler.
   */
  findSnapshotsOlderThan(cutoff: Date): Promise<AlertInstance[]>;
}
