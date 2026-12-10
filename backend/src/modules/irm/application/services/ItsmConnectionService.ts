import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  ITSM_CONNECTION_REPOSITORY,
  IItsmConnectionRepository,
} from "../../domain/repositories/IItsmConnectionRepository";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import { CredentialCipher } from "../../infrastructure/crypto/CredentialCipher";

export interface CreateItsmConnectionInput {
  provider: string;
  name: string;
  baseUrl: string;
  /** Plaintext credentials (provider-specific) — encrypted before persistence. */
  credentials: Record<string, string>;
  projectKey?: string | null;
  /** Plaintext inbound-webhook shared secret — encrypted before persistence. */
  webhookSecret?: string | null;
  enabled?: boolean;
  syncDirection?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateItsmConnectionInput {
  name?: string;
  baseUrl?: string;
  credentials?: Record<string, string>;
  projectKey?: string | null;
  webhookSecret?: string | null;
  enabled?: boolean;
  syncDirection?: string;
  metadata?: Record<string, unknown>;
}

/** Safe, secret-free projection of a connection for API responses. */
export interface ItsmConnectionDto {
  id: string;
  provider: string;
  name: string;
  baseUrl: string;
  projectKey: string | null;
  enabled: boolean;
  syncDirection: string;
  hasWebhookSecret: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/**
 * ItsmConnectionService — CRUD for ITSM connectors. Owns credential/webhook-secret
 * ENCRYPTION so plaintext never reaches the aggregate, the entity, or a response
 * DTO. Responses are always secret-free (only `hasWebhookSecret` is surfaced).
 */
@Injectable()
export class ItsmConnectionService {
  constructor(
    @Inject(ITSM_CONNECTION_REPOSITORY)
    private readonly connections: IItsmConnectionRepository,
    private readonly cipher: CredentialCipher,
  ) {}

  private toDto(c: ItsmConnection): ItsmConnectionDto {
    return {
      id: c.id,
      provider: c.provider,
      name: c.name,
      baseUrl: c.baseUrl,
      projectKey: c.projectKey,
      enabled: c.enabled,
      syncDirection: c.syncDirection,
      hasWebhookSecret: Boolean(c.webhookSecretRef),
      metadata: c.metadata,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  }

  async list(organizationId: string): Promise<ItsmConnectionDto[]> {
    const rows = await this.connections.findByOrganization(organizationId);
    return rows.map((c) => this.toDto(c));
  }

  async get(organizationId: string, id: string): Promise<ItsmConnectionDto> {
    const c = await this.loadOwned(organizationId, id);
    return this.toDto(c);
  }

  async create(
    organizationId: string,
    input: CreateItsmConnectionInput,
  ): Promise<ItsmConnectionDto> {
    const credentialRef = JSON.stringify(this.cipher.encrypt(input.credentials));
    const webhookSecretRef = input.webhookSecret
      ? JSON.stringify(this.cipher.encryptString(input.webhookSecret))
      : null;
    const connection = ItsmConnection.create({
      organizationId,
      provider: input.provider,
      name: input.name,
      baseUrl: input.baseUrl,
      credentialRef,
      projectKey: input.projectKey ?? null,
      webhookSecretRef,
      enabled: input.enabled,
      syncDirection: input.syncDirection,
      metadata: input.metadata,
    });
    await this.connections.save(connection);
    return this.toDto(connection);
  }

  async update(
    organizationId: string,
    id: string,
    input: UpdateItsmConnectionInput,
  ): Promise<ItsmConnectionDto> {
    const connection = await this.loadOwned(organizationId, id);
    connection.update({
      name: input.name,
      baseUrl: input.baseUrl,
      credentialRef: input.credentials
        ? JSON.stringify(this.cipher.encrypt(input.credentials))
        : undefined,
      projectKey: input.projectKey,
      webhookSecretRef:
        input.webhookSecret === undefined
          ? undefined
          : input.webhookSecret
            ? JSON.stringify(this.cipher.encryptString(input.webhookSecret))
            : null,
      enabled: input.enabled,
      syncDirection: input.syncDirection,
      metadata: input.metadata,
    });
    await this.connections.save(connection);
    return this.toDto(connection);
  }

  async remove(organizationId: string, id: string): Promise<void> {
    await this.loadOwned(organizationId, id);
    await this.connections.softDelete(id, organizationId);
  }

  private async loadOwned(
    organizationId: string,
    id: string,
  ): Promise<ItsmConnection> {
    const c = await this.connections.findById(id);
    if (!c || c.organizationId !== organizationId) {
      throw new NotFoundException(`ITSM connection ${id} not found`);
    }
    return c;
  }
}
