/**
 * Cardinality — governance write-side commands (Wave 6).
 *
 * Agent dimension policy CRUD + versioned rollout, and cardinality budget upsert
 * / delete. `organizationId` is ALWAYS the resolved JWT-context org, never
 * client-supplied. Policy JSON payloads are validated in the handler before
 * persistence.
 */
import type { PolicyRolloutStatus } from "../../domain/repositories/IAgentDimensionPolicyRepository";

export class CreateAgentDimensionPolicyCommand {
  constructor(
    readonly organizationId: string,
    readonly collectorCapability: string,
    readonly allowlist: unknown,
    readonly caps: unknown,
    readonly normalizationRules: unknown,
    readonly rolloutStatus?: PolicyRolloutStatus,
  ) {}
}

export class SetPolicyRolloutStatusCommand {
  constructor(
    readonly organizationId: string,
    readonly policyId: string,
    readonly rolloutStatus: PolicyRolloutStatus,
  ) {}
}

export class DeactivateAgentDimensionPolicyCommand {
  constructor(
    readonly organizationId: string,
    readonly policyId: string,
  ) {}
}

export class UpsertCardinalityBudgetCommand {
  constructor(
    readonly organizationId: string,
    readonly signalType: string,
    readonly softLimit: number | null,
    readonly hardLimit: number | null,
    readonly notifyThresholdPct: number,
  ) {}
}

export class DeleteCardinalityBudgetCommand {
  constructor(
    readonly organizationId: string,
    readonly budgetId: string,
  ) {}
}
