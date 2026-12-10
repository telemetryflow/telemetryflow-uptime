import { AggregateRoot } from '@/shared/domain/base/AggregateRoot';
import { RumAppId } from '../value-objects/RumAppId';
import { PublicKey } from '../value-objects/PublicKey';
import { OriginAllowlist } from '../value-objects/OriginAllowlist';
import { RumAppCreatedEvent } from '../events/RumAppCreated.event';
import { RumAppRotatedEvent } from '../events/RumAppRotated.event';
import { RumAppDeactivatedEvent } from '../events/RumAppDeactivated.event';
import { DomainError } from "@/shared/errors";

const MIN_SAMPLING_RATE = 0;
const MAX_SAMPLING_RATE = 1;

export interface RumAppProps {
  organizationId: string;
  name: string;
  publicKey: PublicKey;
  originAllowlist: OriginAllowlist;
  samplingHeadRate: number;
  isActive: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface CreateRumAppProps {
  organizationId: string;
  name: string;
  origins?: string[];
  samplingHeadRate?: number;
  createdBy?: string;
}

export interface ReconstituteRumAppProps {
  id: RumAppId;
  organizationId: string;
  name: string;
  publicKey: string;
  originAllowlist: string[];
  samplingHeadRate: number;
  isActive: boolean;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export interface UpdateRumAppProps {
  name?: string;
  origins?: string[];
  samplingHeadRate?: number;
}

/**
 * RumApp aggregate — a single instrumented web application registered for Real User
 * Monitoring. Authentication is by a PUBLIC key plus a server-side origin allowlist
 * (the browser is untrusted); there is no secret key. Org-scoped, soft-deletable.
 *
 * Private constructor + static factories, getters only (no setters), domain events on
 * create/rotate/deactivate. No framework imports.
 */
export class RumApp extends AggregateRoot<RumAppId> {
  private props: RumAppProps;

  private constructor(id: RumAppId, props: RumAppProps) {
    super();
    this._id = id;
    this.props = props;
  }

  private static assertName(name: string): void {
    if (!name || name.trim().length === 0) {
      throw new DomainError('RumApp name is required', "RUMAPP_NAME_IS_REQUIRED");
    }
    if (name.length > 255) {
      throw new DomainError('RumApp name must be 255 characters or fewer', "RUMAPP_NAME_MUST_BE_255_CHARACTERS_OR_FEWER");
    }
  }

  private static assertSamplingRate(rate: number): void {
    if (
      typeof rate !== 'number' ||
      Number.isNaN(rate) ||
      rate < MIN_SAMPLING_RATE ||
      rate > MAX_SAMPLING_RATE
    ) {
      throw new DomainError('RumApp samplingHeadRate must be between 0 and 1', "RUMAPP_SAMPLINGHEADRATE_MUST_BE_BETWEEN_0_AND_1");
    }
  }

  static create(props: CreateRumAppProps): RumApp {
    RumApp.assertName(props.name);
    const samplingHeadRate = props.samplingHeadRate ?? 1.0;
    RumApp.assertSamplingRate(samplingHeadRate);

    const id = RumAppId.create();
    const publicKey = PublicKey.generate();
    const originAllowlist = OriginAllowlist.create(props.origins ?? []);
    const now = new Date();

    const app = new RumApp(id, {
      organizationId: props.organizationId,
      name: props.name.trim(),
      publicKey,
      originAllowlist,
      samplingHeadRate,
      isActive: true,
      createdBy: props.createdBy,
      createdAt: now,
      updatedAt: now,
      deletedAt: undefined,
    });

    app.addDomainEvent(
      new RumAppCreatedEvent({
        rumAppId: id.getValue(),
        name: app.props.name,
        publicKey: publicKey.getValue(),
        organizationId: props.organizationId,
        createdBy: props.createdBy,
      }),
    );

    return app;
  }

  static reconstitute(props: ReconstituteRumAppProps): RumApp {
    return new RumApp(props.id, {
      organizationId: props.organizationId,
      name: props.name,
      publicKey: PublicKey.fromString(props.publicKey),
      originAllowlist: OriginAllowlist.fromArray(props.originAllowlist),
      samplingHeadRate: props.samplingHeadRate,
      isActive: props.isActive,
      createdBy: props.createdBy,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
  }

  update(changes: UpdateRumAppProps): void {
    if (changes.name !== undefined) {
      RumApp.assertName(changes.name);
      this.props.name = changes.name.trim();
    }
    if (changes.origins !== undefined) {
      this.props.originAllowlist = OriginAllowlist.create(changes.origins);
    }
    if (changes.samplingHeadRate !== undefined) {
      RumApp.assertSamplingRate(changes.samplingHeadRate);
      this.props.samplingHeadRate = changes.samplingHeadRate;
    }
    this.props.updatedAt = new Date();
  }

  /** Rotate the public key. Returns the new key value (for setup display). */
  rotateKey(rotatedBy?: string): string {
    const previous = this.props.publicKey.getValue();
    const next = PublicKey.generate();
    this.props.publicKey = next;
    this.props.updatedAt = new Date();

    this.addDomainEvent(
      new RumAppRotatedEvent({
        rumAppId: this.id.getValue(),
        organizationId: this.props.organizationId,
        previousPublicKey: previous,
        newPublicKey: next.getValue(),
        rotatedBy,
      }),
    );

    return next.getValue();
  }

  deactivate(deactivatedBy?: string): void {
    if (!this.props.isActive) {
      return;
    }
    this.props.isActive = false;
    this.props.updatedAt = new Date();

    this.addDomainEvent(
      new RumAppDeactivatedEvent({
        rumAppId: this.id.getValue(),
        organizationId: this.props.organizationId,
        deactivatedBy,
      }),
    );
  }

  activate(): void {
    if (this.props.isActive) {
      return;
    }
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  softDelete(): void {
    this.props.deletedAt = new Date();
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  /** Whether this app may accept telemetry from the given request origin. */
  acceptsOrigin(origin: string): boolean {
    return this.props.isActive && this.props.originAllowlist.matches(origin);
  }

  isDeleted(): boolean {
    return this.props.deletedAt !== undefined;
  }

  // Getters only — no setters.
  getId(): RumAppId {
    return this.id;
  }

  getOrganizationId(): string {
    return this.props.organizationId;
  }

  getName(): string {
    return this.props.name;
  }

  getPublicKey(): PublicKey {
    return this.props.publicKey;
  }

  getOriginAllowlist(): OriginAllowlist {
    return this.props.originAllowlist;
  }

  getSamplingHeadRate(): number {
    return this.props.samplingHeadRate;
  }

  getIsActive(): boolean {
    return this.props.isActive;
  }

  getCreatedBy(): string | undefined {
    return this.props.createdBy;
  }

  getCreatedAt(): Date {
    return this.props.createdAt;
  }

  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  getDeletedAt(): Date | undefined {
    return this.props.deletedAt;
  }
}
