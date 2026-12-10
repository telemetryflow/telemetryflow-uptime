import { randomUUID } from "crypto";
import { ItsmProvider, ItsmSyncState } from "../value-objects/ItsmProvider";

export interface ItsmSyncRecordProps {
  id: string;
  organizationId: string;
  connectionId: string;
  provider: ItsmProvider;
  /** The IRM incident this ticket mirrors. */
  incidentId: string;
  /** External identifier — ServiceNow sys_id or Jira issue key. */
  externalTicketId: string;
  /** Human-facing URL of the external ticket. */
  externalUrl: string | null;
  syncState: ItsmSyncState;
  /** Last error when syncState === failed. Never contains secrets. */
  lastError: string | null;
  lastSyncedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * ItsmSyncRecord entity — the bidirectional link between an IRM incident and an
 * external ITSM ticket. Identity but no aggregate boundary of its own; owned/
 * queried alongside ItsmConnection. Used by outbound push (to find an existing
 * ticket to update/resolve) and by inbound webhooks (to map an external ticket
 * back to the incident to acknowledge/resolve).
 */
export class ItsmSyncRecord {
  private constructor(private props: ItsmSyncRecordProps) {}

  static create(input: {
    organizationId: string;
    connectionId: string;
    provider: ItsmProvider;
    incidentId: string;
    externalTicketId: string;
    externalUrl?: string | null;
  }): ItsmSyncRecord {
    const now = new Date();
    return new ItsmSyncRecord({
      id: randomUUID(),
      organizationId: input.organizationId,
      connectionId: input.connectionId,
      provider: input.provider,
      incidentId: input.incidentId,
      externalTicketId: input.externalTicketId,
      externalUrl: input.externalUrl ?? null,
      syncState: ItsmSyncState.SYNCED,
      lastError: null,
      lastSyncedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: ItsmSyncRecordProps): ItsmSyncRecord {
    return new ItsmSyncRecord({ ...props });
  }

  markSynced(externalUrl?: string | null): void {
    this.props.syncState = ItsmSyncState.SYNCED;
    this.props.lastError = null;
    this.props.lastSyncedAt = new Date();
    if (externalUrl !== undefined) this.props.externalUrl = externalUrl;
    this.touch();
  }

  markFailed(error: string): void {
    this.props.syncState = ItsmSyncState.FAILED;
    this.props.lastError = error.slice(0, 1000);
    this.touch();
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }

  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get connectionId(): string { return this.props.connectionId; }
  get provider(): ItsmProvider { return this.props.provider; }
  get incidentId(): string { return this.props.incidentId; }
  get externalTicketId(): string { return this.props.externalTicketId; }
  get externalUrl(): string | null { return this.props.externalUrl; }
  get syncState(): ItsmSyncState { return this.props.syncState; }
  get lastError(): string | null { return this.props.lastError; }
  get lastSyncedAt(): Date | null { return this.props.lastSyncedAt; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  toJSON(): ItsmSyncRecordProps {
    return { ...this.props };
  }
}
