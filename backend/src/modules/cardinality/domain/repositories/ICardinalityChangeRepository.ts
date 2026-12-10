/**
 * Cardinality — change/audit repository contract (Wave 4).
 *
 * Writes to the PostgreSQL `cardinality_changes` audit log. In Wave 4 NOTHING is
 * auto-applied: approving a recommendation records an AUDITED decision
 * (approver + before/after tier + cost estimate) with `status = 'approved'` and
 * `applied_at = NULL`. The guarded DDL executor that actually applies a change
 * arrives in Wave 5.
 *
 * All writes are org-scoped: `organizationId` is resolved from the caller's JWT
 * by the presentation layer and passed down — never accepted from the request.
 */

import type {
  CardinalityCostEstimate,
  CardinalityDecisionStatus,
  CardinalityTier,
} from "./ICardinalityReadRepository";

/** DI token for the cardinality change/audit repository. */
export const CARDINALITY_CHANGE_REPOSITORY = "CARDINALITY_CHANGE_REPOSITORY";

/**
 * Measured before/after cost recorded when the guarded DDL executor applies a
 * change (Wave 5). Free-form so the executor can attach index-byte measurements,
 * variance vs. the Wave-4 estimate, and the canary partition it verified on.
 */
export interface CardinalityActualCost {
  action: string;
  indexBytesActual: number;
  indexBytesEstimate: number;
  variancePct: number | null;
  verified: boolean;
  canaryPartitionId?: string | null;
  note?: string;
}

/** One audited tier-change decision row. */
export interface CardinalityChangeRecord {
  id: string;
  organizationId: string;
  catalogColumnId: string | null;
  tableName: string;
  columnName: string;
  beforeTier: CardinalityTier | null;
  afterTier: CardinalityTier | null;
  costEstimate: CardinalityCostEstimate | null;
  costActual: CardinalityActualCost | null;
  status: CardinalityDecisionStatus;
  approvedBy: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Input to record an approve/reject decision (audit entry). */
export interface RecordDecisionInput {
  organizationId: string;
  approvedBy: string;
  tableName: string;
  columnName: string;
  beforeTier: CardinalityTier | null;
  afterTier: CardinalityTier | null;
  costEstimate: CardinalityCostEstimate | null;
  status: Extract<CardinalityDecisionStatus, "approved" | "rejected">;
}

export interface ICardinalityChangeRepository {
  /** Record an approve/reject decision; returns the persisted audit row. */
  recordDecision(input: RecordDecisionInput): Promise<CardinalityChangeRecord>;
  /** List audit entries for an org (newest first), optionally filtered by status. */
  listChanges(
    organizationId: string,
    status?: string,
    limit?: number,
    offset?: number,
  ): Promise<{ items: CardinalityChangeRecord[]; total: number }>;
  /** Latest decision status per `${table}\u0000${column}` for an org. */
  getLatestDecisionMap(
    organizationId: string,
  ): Promise<Map<string, { id: string; status: CardinalityDecisionStatus }>>;
  /**
   * Wave 5: fetch an APPROVED, not-yet-applied change by id, org-scoped. Returns
   * null when it does not exist, is not in `approved` state, or is already
   * applied — the guarded executor only ever acts on an approved, pending row.
   */
  getApprovedChangeById(
    organizationId: string,
    changeId: string,
  ): Promise<CardinalityChangeRecord | null>;
  /** Wave 5: mark a change applied (status=applied, applied_at=NOW, cost_actual). */
  markApplied(
    organizationId: string,
    changeId: string,
    costActual: CardinalityActualCost,
  ): Promise<CardinalityChangeRecord>;
  /** Wave 5: mark a change rolled back (status=rolled_back, cost_actual), applied_at left NULL. */
  markRolledBack(
    organizationId: string,
    changeId: string,
    costActual: CardinalityActualCost,
  ): Promise<CardinalityChangeRecord>;
}
