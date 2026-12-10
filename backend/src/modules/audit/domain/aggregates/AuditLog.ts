import { AggregateRoot } from "@nestjs/cqrs";
import { randomUUID } from "crypto";

export class AuditLog extends AggregateRoot {
  private readonly _id: string;
  private readonly _organizationId: string;
  private readonly _userId: string;
  private readonly _action: string;
  private readonly _resource: string;
  private readonly _resourceId: string;
  private readonly _metadata: Record<string, unknown>;
  private readonly _ipAddress: string;
  private readonly _timestamp: Date;

  private constructor(
    id: string,
    organizationId: string,
    userId: string,
    action: string,
    resource: string,
    resourceId: string,
    metadata: Record<string, unknown>,
    ipAddress: string,
    timestamp: Date,
  ) {
    super();
    this._id = id;
    this._organizationId = organizationId;
    this._userId = userId;
    this._action = action;
    this._resource = resource;
    this._resourceId = resourceId;
    this._metadata = metadata;
    this._ipAddress = ipAddress;
    this._timestamp = timestamp;
  }

  static create(
    organizationId: string,
    userId: string,
    action: string,
    resource: string,
    resourceId: string,
    metadata: Record<string, unknown> = {},
    ipAddress: string = "",
  ): AuditLog {
    const id = randomUUID();
    const timestamp = new Date();
    return new AuditLog(
      id,
      organizationId,
      userId,
      action,
      resource,
      resourceId,
      metadata,
      ipAddress,
      timestamp,
    );
  }

  static reconstitute(
    id: string,
    organizationId: string,
    userId: string,
    action: string,
    resource: string,
    resourceId: string,
    metadata: Record<string, unknown>,
    ipAddress: string,
    timestamp: Date,
  ): AuditLog {
    return new AuditLog(
      id,
      organizationId,
      userId,
      action,
      resource,
      resourceId,
      metadata,
      ipAddress,
      timestamp,
    );
  }

  get id(): string {
    return this._id;
  }

  get organizationId(): string {
    return this._organizationId;
  }

  get userId(): string {
    return this._userId;
  }

  get action(): string {
    return this._action;
  }

  get resource(): string {
    return this._resource;
  }

  get resourceId(): string {
    return this._resourceId;
  }

  get metadata(): Record<string, unknown> {
    return this._metadata;
  }

  get ipAddress(): string {
    return this._ipAddress;
  }

  get timestamp(): Date {
    return this._timestamp;
  }
}
