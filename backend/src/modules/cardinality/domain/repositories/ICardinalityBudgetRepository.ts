/**
 * Cardinality — budget repository contract (Wave 6).
 *
 * CRUD over the PostgreSQL `cardinality_budgets` table (org × signal soft/hard
 * limits + notify thresholds). Enforced at the OTLP ingest edge by the budget
 * guard. Every read/write is org-scoped — `organizationId` is resolved from the
 * caller's JWT (management API) or the authenticated ingest/agent key (guard),
 * NEVER from the request body.
 */

/** DI token for the cardinality budget repository. */
export const CARDINALITY_BUDGET_REPOSITORY = "CARDINALITY_BUDGET_REPOSITORY";

/** One org × signal budget row (camelCased for the API). */
export interface CardinalityBudgetRecord {
  id: string;
  organizationId: string;
  signalType: string;
  softLimit: number | null;
  hardLimit: number | null;
  notifyThresholdPct: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Upsert input for an org × signal budget. */
export interface UpsertBudgetInput {
  organizationId: string;
  signalType: string;
  softLimit: number | null;
  hardLimit: number | null;
  notifyThresholdPct: number;
}

export interface ICardinalityBudgetRepository {
  /** Upsert a budget for (org, signal); returns the persisted row. */
  upsert(input: UpsertBudgetInput): Promise<CardinalityBudgetRecord>;
  /** List active budgets for an org. */
  list(organizationId: string): Promise<CardinalityBudgetRecord[]>;
  /** Fetch one budget by id, org-scoped. */
  getById(
    organizationId: string,
    id: string,
  ): Promise<CardinalityBudgetRecord | null>;
  /** Fetch the active budget for (org, signal), or null. */
  getForSignal(
    organizationId: string,
    signalType: string,
  ): Promise<CardinalityBudgetRecord | null>;
  /** Soft-delete a budget, org-scoped. */
  deactivate(organizationId: string, id: string): Promise<boolean>;
}
