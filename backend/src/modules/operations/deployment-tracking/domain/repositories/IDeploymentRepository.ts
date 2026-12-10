import {
  CanonicalDeploymentEvent,
  DeploymentRecord,
  DeploymentProvider,
  DeploymentStatusValue,
} from "../types";

export const DEPLOYMENT_REPOSITORY = "DEPLOYMENT_REPOSITORY";

/** Upsert input — the canonical event already attributed to a tenant/project. */
export type DeploymentUpsertInput = CanonicalDeploymentEvent;

export interface DeploymentUpsertResult {
  id: string;
  /** true when this call created the deployment (first sighting). */
  created: boolean;
  /** The status BEFORE this upsert (null when created). */
  previousStatus: DeploymentStatusValue | null;
  /** The status AFTER this upsert. */
  status: DeploymentStatusValue;
  /** true when the status actually changed (not an idempotent replay). */
  statusChanged: boolean;
}

export interface DeploymentListFilter {
  tenantId: string;
  projectId?: string;
  service?: string;
  environment?: string;
  provider?: DeploymentProvider;
  status?: DeploymentStatusValue;
  limit: number;
  offset: number;
}

/**
 * PostgreSQL repository for the `deployments` state table (guidelines §2).
 * Upsert is idempotent on `(tenant_id, provider, external_id)` and enforces the
 * status state-machine; reads are tenant-scoped.
 */
export interface IDeploymentRepository {
  /**
   * Create-or-update the deployment for `(tenant, provider, external_id)`. On an
   * existing row, applies the status transition (rejects an illegal one) and
   * updates mutable fields. Returns what changed so the handler can emit the
   * right domain events.
   */
  upsert(input: DeploymentUpsertInput): Promise<DeploymentUpsertResult>;

  /** Current state by id within a tenant (null when absent). */
  findById(tenantId: string, id: string): Promise<DeploymentRecord | null>;

  /** Tenant-scoped, filtered, paginated list of current deployment state. */
  list(
    filter: DeploymentListFilter,
  ): Promise<{ items: DeploymentRecord[]; total: number }>;
}
