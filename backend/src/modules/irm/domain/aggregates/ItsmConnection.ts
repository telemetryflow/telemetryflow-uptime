import { randomUUID } from "crypto";
import {
  ItsmProvider,
  ItsmSyncDirection,
  isItsmProvider,
  isItsmSyncDirection,
} from "../value-objects/ItsmProvider";

/** Raised on any ITSM connection invariant violation (→ HTTP 400 via filter). */
export class ItsmDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ItsmDomainError";
  }
}

export interface ItsmConnectionProps {
  id: string;
  organizationId: string;
  provider: ItsmProvider;
  /** Human label for the connector (e.g. "Prod ServiceNow"). */
  name: string;
  /** Public HTTPS base URL of the ITSM instance. Validated (SSRF) before any fetch. */
  baseUrl: string;
  /**
   * OPAQUE reference to the stored credential (encrypted blob id / secret-manager
   * ref). NEVER the plaintext username/password/token/api-key. The cipher lives in
   * the infrastructure layer; the domain only ever holds this reference.
   */
  credentialRef: string;
  /** Jira project key (e.g. "OPS"); null for ServiceNow. */
  projectKey: string | null;
  /**
   * OPAQUE reference to the inbound-webhook shared secret used to verify callbacks.
   * Never the plaintext secret.
   */
  webhookSecretRef: string | null;
  enabled: boolean;
  syncDirection: ItsmSyncDirection;
  /** Non-sensitive provider metadata (issue type, default assignment group, …). */
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

function normalizeBaseUrl(baseUrl: string): string {
  const trimmed = (baseUrl ?? "").trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ItsmDomainError("baseUrl must be a valid absolute URL");
  }
  if (parsed.protocol !== "https:") {
    throw new ItsmDomainError("baseUrl must use HTTPS");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

/**
 * ItsmConnection aggregate — an org-scoped connector to an external ITSM system
 * (ServiceNow or Jira). Hand-rolled to match the neighbouring IRM aggregates
 * (private ctor + static create/reconstitute, getters only, DomainError on
 * invalid). Holds ONLY an opaque credential reference — plaintext secrets never
 * enter the domain or the persisted entity.
 */
export class ItsmConnection {
  private constructor(private props: ItsmConnectionProps) {}

  static create(input: {
    organizationId: string;
    provider: string;
    name: string;
    baseUrl: string;
    credentialRef: string;
    projectKey?: string | null;
    webhookSecretRef?: string | null;
    enabled?: boolean;
    syncDirection?: string;
    metadata?: Record<string, unknown>;
  }): ItsmConnection {
    if (!input.organizationId) {
      throw new ItsmDomainError("organizationId is required");
    }
    if (!isItsmProvider(input.provider)) {
      throw new ItsmDomainError(`Unsupported ITSM provider: ${input.provider}`);
    }
    if (!input.name || !input.name.trim()) {
      throw new ItsmDomainError("name is required");
    }
    if (!input.credentialRef) {
      throw new ItsmDomainError("credentialRef is required");
    }
    const provider = input.provider as ItsmProvider;
    const direction = input.syncDirection ?? ItsmSyncDirection.BIDIRECTIONAL;
    if (!isItsmSyncDirection(direction)) {
      throw new ItsmDomainError(`Invalid syncDirection: ${direction}`);
    }
    if (provider === ItsmProvider.JIRA && !input.projectKey) {
      throw new ItsmDomainError("projectKey is required for Jira connections");
    }

    const now = new Date();
    return new ItsmConnection({
      id: randomUUID(),
      organizationId: input.organizationId,
      provider,
      name: input.name.trim(),
      baseUrl: normalizeBaseUrl(input.baseUrl),
      credentialRef: input.credentialRef,
      projectKey: input.projectKey ?? null,
      webhookSecretRef: input.webhookSecretRef ?? null,
      enabled: input.enabled ?? true,
      syncDirection: direction as ItsmSyncDirection,
      metadata: input.metadata ?? {},
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: ItsmConnectionProps): ItsmConnection {
    return new ItsmConnection({ ...props });
  }

  update(input: {
    name?: string;
    baseUrl?: string;
    credentialRef?: string;
    projectKey?: string | null;
    webhookSecretRef?: string | null;
    enabled?: boolean;
    syncDirection?: string;
    metadata?: Record<string, unknown>;
  }): void {
    if (input.name !== undefined) {
      if (!input.name.trim()) throw new ItsmDomainError("name cannot be empty");
      this.props.name = input.name.trim();
    }
    if (input.baseUrl !== undefined) {
      this.props.baseUrl = normalizeBaseUrl(input.baseUrl);
    }
    if (input.credentialRef !== undefined && input.credentialRef) {
      this.props.credentialRef = input.credentialRef;
    }
    if (input.projectKey !== undefined) this.props.projectKey = input.projectKey;
    if (input.webhookSecretRef !== undefined) {
      this.props.webhookSecretRef = input.webhookSecretRef;
    }
    if (input.enabled !== undefined) this.props.enabled = input.enabled;
    if (input.syncDirection !== undefined) {
      if (!isItsmSyncDirection(input.syncDirection)) {
        throw new ItsmDomainError(`Invalid syncDirection: ${input.syncDirection}`);
      }
      this.props.syncDirection = input.syncDirection as ItsmSyncDirection;
    }
    if (input.metadata !== undefined) this.props.metadata = input.metadata;
    if (
      this.props.provider === ItsmProvider.JIRA &&
      !this.props.projectKey
    ) {
      throw new ItsmDomainError("projectKey is required for Jira connections");
    }
    this.touch();
  }

  /** Can this connector push incidents OUT to the ITSM system? */
  allowsOutbound(): boolean {
    return (
      this.props.enabled &&
      (this.props.syncDirection === ItsmSyncDirection.OUTBOUND ||
        this.props.syncDirection === ItsmSyncDirection.BIDIRECTIONAL)
    );
  }

  /** Can this connector accept INBOUND status callbacks from the ITSM system? */
  allowsInbound(): boolean {
    return (
      this.props.enabled &&
      (this.props.syncDirection === ItsmSyncDirection.INBOUND ||
        this.props.syncDirection === ItsmSyncDirection.BIDIRECTIONAL)
    );
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }

  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get provider(): ItsmProvider { return this.props.provider; }
  get name(): string { return this.props.name; }
  get baseUrl(): string { return this.props.baseUrl; }
  get credentialRef(): string { return this.props.credentialRef; }
  get projectKey(): string | null { return this.props.projectKey; }
  get webhookSecretRef(): string | null { return this.props.webhookSecretRef; }
  get enabled(): boolean { return this.props.enabled; }
  get syncDirection(): ItsmSyncDirection { return this.props.syncDirection; }
  get metadata(): Record<string, unknown> { return { ...this.props.metadata }; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  toJSON(): ItsmConnectionProps {
    return { ...this.props, metadata: { ...this.props.metadata } };
  }
}
