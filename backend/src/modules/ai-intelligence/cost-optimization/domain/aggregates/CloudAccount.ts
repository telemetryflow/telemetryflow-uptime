import { AggregateRoot } from "@nestjs/cqrs";

export type CloudAccountStatus = "pending" | "syncing" | "synced" | "error";

export interface CloudAccountProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  provider: string;
  accountIdentifier?: string;
  credentials: Record<string, any>;
  syncConfig: Record<string, any>;
  status: CloudAccountStatus;
  lastSyncAt?: Date;
  lastSyncError?: string;
  consecutiveSyncFailures: number;
  isEnabled: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class CloudAccount extends AggregateRoot {
  private props: CloudAccountProps;

  constructor(props: CloudAccountProps) {
    super();
    this.props = props;
  }

  get id(): string {
    return this.props.id;
  }
  get organizationId(): string {
    return this.props.organizationId;
  }
  get workspaceId(): string | undefined {
    return this.props.workspaceId;
  }
  get name(): string {
    return this.props.name;
  }
  get provider(): string {
    return this.props.provider;
  }
  get accountIdentifier(): string | undefined {
    return this.props.accountIdentifier;
  }
  get credentials(): Record<string, any> {
    return this.props.credentials;
  }
  get syncConfig(): Record<string, any> {
    return this.props.syncConfig;
  }
  get status(): CloudAccountStatus {
    return this.props.status;
  }
  get lastSyncAt(): Date | undefined {
    return this.props.lastSyncAt;
  }
  get lastSyncError(): string | undefined {
    return this.props.lastSyncError;
  }
  get consecutiveSyncFailures(): number {
    return this.props.consecutiveSyncFailures;
  }
  get isEnabled(): boolean {
    return this.props.isEnabled;
  }
  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }
  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }

  enable(): void {
    this.props.isEnabled = true;
    this.props.status = "pending";
  }

  disable(): void {
    this.props.isEnabled = false;
  }

  updateCredentials(
    credentials: Record<string, any>,
    syncConfig?: Record<string, any>,
  ): void {
    this.props.credentials = credentials;
    if (syncConfig) this.props.syncConfig = syncConfig;
  }

  markSyncing(): void {
    this.props.status = "syncing";
  }

  markSynced(): void {
    this.props.status = "synced";
    this.props.lastSyncAt = new Date();
    this.props.lastSyncError = undefined;
    this.props.consecutiveSyncFailures = 0;
  }

  markError(message: string): void {
    this.props.status = "error";
    this.props.lastSyncError = message;
    this.props.consecutiveSyncFailures += 1;
  }

  update(
    changes: Partial<
      Pick<CloudAccountProps, "name" | "accountIdentifier" | "syncConfig">
    >,
  ): void {
    if (changes.name !== undefined) this.props.name = changes.name;
    if (changes.accountIdentifier !== undefined)
      this.props.accountIdentifier = changes.accountIdentifier;
    if (changes.syncConfig !== undefined)
      this.props.syncConfig = changes.syncConfig;
  }

  toProps(): CloudAccountProps {
    return { ...this.props };
  }
}
