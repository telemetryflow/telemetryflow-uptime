/**
 * Cardinality — write-side CQRS commands (Wave 4).
 *
 * Approve / reject a tier recommendation. NOTHING is applied here — approving
 * records an AUDITED decision in `cardinality_changes` (guarded DDL execution is
 * Wave 5). `organizationId` and `userId` are the resolved JWT-context values,
 * never client-supplied.
 */

export class ApproveCardinalityRecommendationCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly tableName: string,
    readonly columnName: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class RejectCardinalityRecommendationCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly tableName: string,
    readonly columnName: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

/**
 * Wave 5: apply an APPROVED tier change via the guarded DDL executor. Privileged
 * (`cardinality:manage`). `dryRun` (or the executor feature flag being off)
 * returns the plan without touching ClickHouse. `organizationId`/`userId` are
 * resolved from the JWT — never client-supplied.
 */
export class ApplyCardinalityChangeCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly changeId: string,
    readonly dryRun: boolean,
  ) {}
}
