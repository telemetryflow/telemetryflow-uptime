/**
 * Cardinality — agent dimension policy repository contract (Wave 6).
 *
 * CRUD + versioned rollout over the PostgreSQL `agent_dimension_policies` table,
 * plus a distribution read the TFO-Agent config-sync channel pulls. Every read
 * and write is org-scoped: `organizationId` is resolved from the caller's JWT
 * (management API) or from the authenticated agent API key (distribution API) —
 * NEVER accepted from the request body/query.
 */

import type {
  DimensionCap,
  NormalizationRule,
} from "../../application/services/policy-validation";

/** DI token for the agent dimension policy repository. */
export const AGENT_DIMENSION_POLICY_REPOSITORY =
  "AGENT_DIMENSION_POLICY_REPOSITORY";

/** Versioned rollout lifecycle for a dimension policy. */
export type PolicyRolloutStatus =
  | "pending"
  | "canary"
  | "active"
  | "superseded"
  | "rolled_back";

/** One agent dimension policy row (camelCased for the API). */
export interface AgentDimensionPolicyRecord {
  id: string;
  organizationId: string;
  collectorCapability: string;
  allowlist: string[];
  caps: DimensionCap[];
  normalizationRules: NormalizationRule[];
  version: number;
  rolloutStatus: PolicyRolloutStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Input to create a new policy (version is assigned by the repository). */
export interface CreatePolicyInput {
  organizationId: string;
  collectorCapability: string;
  allowlist: string[];
  caps: DimensionCap[];
  normalizationRules: NormalizationRule[];
  /** Initial rollout status (defaults to `pending`). */
  rolloutStatus?: PolicyRolloutStatus;
}

/** Compact policy shape returned to the collector on config-sync. */
export interface DistributedPolicy {
  collectorCapability: string;
  version: number;
  rolloutStatus: PolicyRolloutStatus;
  allowlist: string[];
  caps: DimensionCap[];
  normalizationRules: NormalizationRule[];
  updatedAt: string;
}

export interface IAgentDimensionPolicyRepository {
  /** Create a new policy version for (org, capability); returns the persisted row. */
  create(input: CreatePolicyInput): Promise<AgentDimensionPolicyRecord>;
  /** List policies for an org (newest first), optionally filtered by capability. */
  list(
    organizationId: string,
    capability?: string,
    limit?: number,
    offset?: number,
  ): Promise<{ items: AgentDimensionPolicyRecord[]; total: number }>;
  /** Fetch one policy by id, org-scoped. */
  getById(
    organizationId: string,
    id: string,
  ): Promise<AgentDimensionPolicyRecord | null>;
  /** Update a policy's rollout status (org-scoped). Returns the updated row. */
  setRolloutStatus(
    organizationId: string,
    id: string,
    status: PolicyRolloutStatus,
  ): Promise<AgentDimensionPolicyRecord | null>;
  /** Soft-delete (deactivate) a policy, org-scoped. */
  deactivate(organizationId: string, id: string): Promise<boolean>;
  /**
   * Distribution read: the CURRENT active policy per collector capability for an
   * org (highest active version), for the TFO-Agent config-sync channel.
   * Optionally filtered to a single capability. Only `active`/`canary` rows.
   */
  getActivePoliciesForDistribution(
    organizationId: string,
    capability?: string,
  ): Promise<DistributedPolicy[]>;
}
