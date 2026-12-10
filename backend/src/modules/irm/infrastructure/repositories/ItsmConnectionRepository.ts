import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ItsmConnection } from "../../domain/aggregates/ItsmConnection";
import {
  ItsmProvider,
  ItsmSyncDirection,
} from "../../domain/value-objects/ItsmProvider";
import { IItsmConnectionRepository } from "../../domain/repositories/IItsmConnectionRepository";
import { ItsmConnectionEntity } from "../entities/ItsmConnection.entity";

@Injectable()
export class ItsmConnectionRepository implements IItsmConnectionRepository {
  constructor(
    @InjectRepository(ItsmConnectionEntity)
    private readonly repo: Repository<ItsmConnectionEntity>,
  ) {}

  private toDomain(e: ItsmConnectionEntity): ItsmConnection {
    return ItsmConnection.reconstitute({
      id: e.id,
      organizationId: e.organizationId,
      provider: e.provider as ItsmProvider,
      name: e.name,
      baseUrl: e.baseUrl,
      // The persisted envelope IS the opaque credential reference the domain holds.
      credentialRef: JSON.stringify(e.encryptedCredentials),
      projectKey: e.projectKey,
      webhookSecretRef: e.encryptedWebhookSecret
        ? JSON.stringify(e.encryptedWebhookSecret)
        : null,
      enabled: e.enabled,
      syncDirection: e.syncDirection as ItsmSyncDirection,
      metadata: e.metadata ?? {},
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    });
  }

  async findById(id: string): Promise<ItsmConnection | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findByOrganization(organizationId: string): Promise<ItsmConnection[]> {
    const rows = await this.repo.find({
      where: { organizationId },
      order: { createdAt: "DESC" },
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findOutboundEnabled(organizationId: string): Promise<ItsmConnection[]> {
    const rows = await this.repo.find({
      where: { organizationId, enabled: true },
    });
    return rows.map((e) => this.toDomain(e)).filter((c) => c.allowsOutbound());
  }

  async findByProvider(
    organizationId: string,
    provider: ItsmProvider,
  ): Promise<ItsmConnection[]> {
    const rows = await this.repo.find({
      where: { organizationId, provider },
    });
    return rows.map((e) => this.toDomain(e));
  }

  async save(connection: ItsmConnection): Promise<void> {
    const p = connection.toJSON();
    await this.repo.save({
      id: p.id,
      organizationId: p.organizationId,
      provider: p.provider,
      name: p.name,
      baseUrl: p.baseUrl,
      // credentialRef / webhookSecretRef carry the JSON-serialised cipher envelope.
      encryptedCredentials: JSON.parse(p.credentialRef) as Record<string, unknown>,
      projectKey: p.projectKey,
      encryptedWebhookSecret: p.webhookSecretRef
        ? (JSON.parse(p.webhookSecretRef) as Record<string, unknown>)
        : null,
      enabled: p.enabled,
      syncDirection: p.syncDirection,
      metadata: p.metadata,
    });
  }

  async softDelete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
