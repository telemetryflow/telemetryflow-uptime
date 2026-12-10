/**
 * MongoDB Community Domain Events
 */

export class MongoInstanceRegisteredEvent {
  constructor(
    public readonly instanceId: string,
    public readonly instanceAddress: string,
    public readonly organizationId: string,
  ) {}
}

export class MongoInstanceStatusChangedEvent {
  constructor(
    public readonly instanceId: string,
    public readonly oldStatus: string,
    public readonly newStatus: string,
    public readonly organizationId: string,
  ) {}
}

export class MongoReplicaSetStatusChangedEvent {
  constructor(
    public readonly replicaSetId: string,
    public readonly replicaSetName: string,
    public readonly oldStatus: string,
    public readonly newStatus: string,
    public readonly organizationId: string,
  ) {}
}

export class ReplicationLagExceededEvent {
  constructor(
    public readonly instanceId: string,
    public readonly replicaSet: string,
    public readonly lagSeconds: number,
    public readonly thresholdSeconds: number,
    public readonly organizationId: string,
  ) {}
}
