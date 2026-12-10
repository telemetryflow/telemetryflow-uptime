/**
 * Cardinality — governance read-side queries (Wave 6).
 *
 * `organizationId` on every query is the resolved context org (JWT for the
 * management API; the authenticated agent API key for the distribution query) —
 * never a client-supplied value.
 */

export class ListAgentDimensionPoliciesQuery {
  constructor(
    readonly organizationId: string,
    readonly capability?: string,
    readonly limit?: number,
    readonly offset?: number,
  ) {}
}

export class GetAgentDimensionPolicyQuery {
  constructor(
    readonly organizationId: string,
    readonly policyId: string,
  ) {}
}

/** Distribution read for the TFO-Agent config-sync channel (agent-authed). */
export class GetDistributedPoliciesQuery {
  constructor(
    readonly organizationId: string,
    readonly capability?: string,
  ) {}
}

export class ListCardinalityBudgetsQuery {
  constructor(readonly organizationId: string) {}
}
