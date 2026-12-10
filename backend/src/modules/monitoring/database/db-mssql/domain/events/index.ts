export class MssqlInstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly host: string,
    public readonly port: number,
  ) {}
}

export class MssqlInstanceDeregisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class MssqlInstanceStatusChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly oldStatus: string,
    public readonly newStatus: string,
  ) {}
}

export class MssqlMonitoringRuleTriggeredEvent {
  constructor(
    public readonly ruleId: string,
    public readonly instanceId: string,
    public readonly metricName: string,
    public readonly currentValue: number,
    public readonly threshold: number,
    public readonly severity: string,
  ) {}
}

export class MssqlAgHealthChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly replicaName: string,
    public readonly oldState: string,
    public readonly newState: string,
  ) {}
}

export class MssqlDeadlockDetectedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly count: number,
    public readonly timestamp: Date,
  ) {}
}

export class MssqlQueryRegressionEvent {
  constructor(
    public readonly instanceId: string,
    public readonly queryHash: string,
    public readonly currentCpu: number,
    public readonly previousCpu: number,
    public readonly regressionFactor: number,
  ) {}
}
