export class ListMonitoringRulesQuery {
  constructor(
    public readonly orgId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly instanceId?: string,
  ) {}
}

export class GetMonitoringRuleQuery {
  constructor(public readonly ruleId: string, public readonly orgId: string) {}
}

export class GetInstanceTagsQuery {
  constructor(public readonly instanceId: string, public readonly orgId: string) {}
}

export class GetInstanceRulesQuery {
  constructor(public readonly instanceId: string, public readonly orgId: string) {}
}
