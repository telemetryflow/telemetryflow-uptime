import { ErrorIssueEntity, IssueState } from "../../infrastructure/persistence/entities";

export const ERROR_ISSUE_REPOSITORY = "ERROR_ISSUE_REPOSITORY";

/** Filters for listing issues (spec §11.1 GET /errors/issues). */
export interface ListIssuesFilter {
  tenantId: string;
  projectIds?: string[];
  state?: IssueState;
  level?: string;
  assigneeId?: string;
  query?: string;
  limit: number;
  offset: number;
}

/** Partial state mutation applied to an issue (spec §11.1 PATCH). */
export interface IssueStatePatch {
  state?: IssueState;
  substatus?: string | null;
  assigneeId?: string | null;
  assigneeTeamId?: string | null;
  priority?: string | null;
  ignoreUntil?: Date | null;
  ignoreUntilCount?: number | null;
  resolvedInRelease?: string | null;
  resolvedAt?: Date | null;
  aiSummary?: string | null;
}

/** An error_issue_activity row to append (spec §6.3 / §7). */
export interface IssueActivityInput {
  issueId: string;
  type: string;
  actorId: string | null;
  data: Record<string, unknown>;
}

/** An external link appended to an issue (spec §14.2 — Sentry/Jira). */
export interface IssueExternalLink {
  source: string; // e.g. "sentry"
  id: string; // external issue id (dedup key within a source)
  url: string;
}

/** Input for find-or-create of an issue by fingerprint (spec §6.3, Gate 1 grouping). */
export interface UpsertIssueInput {
  tenantId: string;
  projectId: string;
  fingerprint: string;
  fingerprintVersion: number;
  title: string;
  culprit: string;
  level: string;
  release: string;
}

/** Result of upsertForFingerprint — the resolved issue plus what happened. */
export interface UpsertIssueResult {
  issueId: string;
  shortId: string;
  /** true when this call created the issue (first time the fingerprint is seen). */
  created: boolean;
  /** true when an already-RESOLVED issue was flipped back to REGRESSED. */
  regressed: boolean;
}

/**
 * PostgreSQL repository for Issue state (spec §6.3). Owns reads/writes of the
 * mutable error_issues row, the fingerprint mapping (merge/unmerge) and the
 * activity trail. ClickHouse aggregates are read via IErrorEventReadRepository.
 */
export interface IErrorIssueRepository {
  /**
   * Find the issue owning a fingerprint, or create it (first sighting). Also
   * flips an already-RESOLVED issue to REGRESSED when a new event arrives.
   * Atomic + idempotent under concurrency (spec §6.3, Gate 1 grouping).
   */
  upsertForFingerprint(input: UpsertIssueInput): Promise<UpsertIssueResult>;
  listIssues(filter: ListIssuesFilter): Promise<ErrorIssueEntity[]>;
  findById(tenantId: string, issueId: string): Promise<ErrorIssueEntity | null>;
  findByIds(tenantId: string, issueIds: string[]): Promise<ErrorIssueEntity[]>;
  applyStatePatch(
    tenantId: string,
    issueId: string,
    patch: IssueStatePatch,
  ): Promise<ErrorIssueEntity | null>;
  addActivity(activity: IssueActivityInput): Promise<void>;
  listActivity(issueId: string, limit: number): Promise<unknown[]>;
  /** Re-point the given fingerprints at the target issue (merge). */
  repointFingerprints(
    tenantId: string,
    fingerprints: string[],
    targetIssueId: string,
  ): Promise<number>;
  /**
   * Append an external link to an issue, de-duplicated by (source, id).
   * Returns false when the issue does not exist. Idempotent: a duplicate link
   * is a no-op and still returns true.
   */
  appendExternalLink(
    tenantId: string,
    issueId: string,
    link: IssueExternalLink,
  ): Promise<boolean>;
}
