/**
 * Raised when rule analytics detects that a firewall rule is shadowed by an
 * earlier, broader rule with the same action (it can never match traffic).
 * Consumed by the alerting bridge to fire an INFO alert.
 */
export class RuleShadowedDetectedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly ruleId: string,
    public readonly ruleName: string,
    public readonly shadowedByRuleId: string,
    public readonly shadowedByRuleName: string,
  ) {
    this.occurredAt = new Date();
  }
}
