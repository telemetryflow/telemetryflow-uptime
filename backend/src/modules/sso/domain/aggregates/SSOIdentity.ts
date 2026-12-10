import { AggregateRoot } from '@nestjs/cqrs';
import { SSOUserLinkedEvent } from '../events/SSOUserLinked.event';
import { SSOProviderId } from '../value-objects/SSOProviderId';

export class SSOIdentity extends AggregateRoot {
  private readonly _id: string;
  private readonly _userId: string;
  private readonly _provider: SSOProviderId;
  private readonly _externalId: string;
  private readonly _email: string;
  private readonly _displayName: string | null;
  private readonly _createdAt: Date;
  private readonly _updatedAt: Date;

  private constructor(params: {
    id: string;
    userId: string;
    provider: SSOProviderId;
    externalId: string;
    email: string;
    displayName: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    super();
    this._id = params.id;
    this._userId = params.userId;
    this._provider = params.provider;
    this._externalId = params.externalId;
    this._email = params.email;
    this._displayName = params.displayName;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  static create(params: {
    id: string;
    userId: string;
    provider: string;
    externalId: string;
    email: string;
    displayName?: string | null;
  }): SSOIdentity {
    const now = new Date();
    const identity = new SSOIdentity({
      id: params.id,
      userId: params.userId,
      provider: SSOProviderId.create(params.provider),
      externalId: params.externalId,
      email: params.email,
      displayName: params.displayName ?? null,
      createdAt: now,
      updatedAt: now,
    });
    identity.apply(
      new SSOUserLinkedEvent(
        params.id,
        params.userId,
        params.provider,
        params.externalId,
        now,
      ),
    );
    return identity;
  }

  static reconstitute(params: {
    id: string;
    userId: string;
    provider: string;
    externalId: string;
    email: string;
    displayName: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): SSOIdentity {
    return new SSOIdentity({
      id: params.id,
      userId: params.userId,
      provider: SSOProviderId.reconstitute(params.provider),
      externalId: params.externalId,
      email: params.email,
      displayName: params.displayName,
      createdAt: params.createdAt,
      updatedAt: params.updatedAt,
    });
  }

  get id(): string {
    return this._id;
  }

  get userId(): string {
    return this._userId;
  }

  get provider(): SSOProviderId {
    return this._provider;
  }

  get externalId(): string {
    return this._externalId;
  }

  get email(): string {
    return this._email;
  }

  get displayName(): string | null {
    return this._displayName;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }
}
