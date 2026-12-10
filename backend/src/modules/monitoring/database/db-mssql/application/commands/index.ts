export class RegisterMssqlInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly host: string,
    public readonly port: number,
    public readonly instanceName?: string,
    public readonly authType?: string,
    public readonly username?: string,
    public readonly password?: string,
    public readonly domain?: string,
    public readonly databaseName?: string,
    public readonly encrypt?: boolean,
    public readonly trustServerCertificate?: boolean,
    public readonly tags?: Record<string, unknown>,
    public readonly collectionIntervalSeconds?: number,
    public readonly queryAnalyticsEnabled?: boolean,
    public readonly indexMonitoringEnabled?: boolean,
    public readonly agMonitoringEnabled?: boolean,
    public readonly includeDatabases?: string[],
    public readonly excludeDatabases?: string[],
  ) {}
}

export class UpdateMssqlInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly displayName?: string,
    public readonly host?: string,
    public readonly port?: number,
    public readonly instanceName?: string,
    public readonly authType?: string,
    public readonly username?: string,
    public readonly password?: string,
    public readonly domain?: string,
    public readonly databaseName?: string,
    public readonly encrypt?: boolean,
    public readonly trustServerCertificate?: boolean,
    public readonly tags?: Record<string, unknown>,
    public readonly collectionIntervalSeconds?: number,
    public readonly queryAnalyticsEnabled?: boolean,
    public readonly indexMonitoringEnabled?: boolean,
    public readonly agMonitoringEnabled?: boolean,
    public readonly includeDatabases?: string[],
    public readonly excludeDatabases?: string[],
  ) {}
}

export class DeregisterMssqlInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class TestMssqlConnectionCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class CreateMonitoringRuleCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricName: string,
    public readonly operator: string,
    public readonly threshold: number,
    public readonly durationSeconds?: number,
    public readonly severity?: string,
    public readonly enabled?: boolean,
    public readonly notificationChannelIds?: string[],
    public readonly cooldownSeconds?: number,
  ) {}
}

export class UpdateMonitoringRuleCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly metricName?: string,
    public readonly operator?: string,
    public readonly threshold?: number,
    public readonly durationSeconds?: number,
    public readonly severity?: string,
    public readonly enabled?: boolean,
    public readonly notificationChannelIds?: string[],
    public readonly cooldownSeconds?: number,
  ) {}
}

export class DeleteMonitoringRuleCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
