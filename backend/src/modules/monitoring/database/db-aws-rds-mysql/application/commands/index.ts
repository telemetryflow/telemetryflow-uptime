export class CreateCredentialCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly credentialType: string,
    public readonly accessKeyId?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
    public readonly externalId?: string,
    public readonly region: string = "us-east-1",
    public readonly workspaceId?: string,
  ) {}
}

export class UpdateCredentialCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly secretAccessKey?: string,
    public readonly roleArn?: string,
    public readonly externalId?: string,
    public readonly region?: string,
  ) {}
}

export class DeleteCredentialCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class ValidateCredentialCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class RegisterInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly credentialId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly displayName?: string,
    public readonly workspaceId?: string,
  ) {}
}

export class UpdateInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly displayName?: string,
    public readonly collectionEnabled?: boolean,
    public readonly agentConnectionId?: string,
  ) {}
}

export class DeleteInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class RefreshInstanceMetadataCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class IngestCloudwatchMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly startTime: Date,
    public readonly endTime: Date,
  ) {}
}

export class IngestEnhancedMonitoringCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class IngestPerformanceInsightsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class IngestRdsEventsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly startTime: Date,
    public readonly endTime: Date,
  ) {}
}

export class IngestSlowQueryLogCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class IngestAgentMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly payload: any,
  ) {}
}
