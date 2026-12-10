import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetInstanceQuery } from "../queries/GetInstance.query";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { CredentialEncryptionService } from "../services/CredentialEncryption.service";

@QueryHandler(GetInstanceQuery)
export class GetInstanceHandler implements IQueryHandler<GetInstanceQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    private readonly encryption: CredentialEncryptionService,
  ) {}

  async execute(query: GetInstanceQuery) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(query.instanceId),
    );
    if (!instance || instance.organizationId !== query.orgId) {
      throw new NotFoundException("Instance not found");
    }
    return this.toDto(instance);
  }

  private toDto(instance: any) {
    const masked = { ...instance.connectionConfig } as Record<string, unknown>;
    for (const field of [
      "password",
      "secretAccessKey",
      "apiSecret",
      "apiKey",
    ]) {
      if (masked[field]) masked[field] = "***";
    }
    return {
      id: instance.id.value,
      name: instance.name,
      displayName: instance.displayName,
      type: instance.type,
      host: instance.host,
      port: instance.port,
      databaseName: instance.databaseName,
      version: instance.version,
      provider: instance.provider,
      region: instance.region,
      environment: instance.environment,
      status: instance.status,
      connectionConfig: masked,
      collectionConfig: instance.collectionConfig,
      metadata: instance.metadata,
      lastSeenAt: instance.lastSeenAt,
      lastError: instance.lastError,
      errorCount: instance.errorCount,
      maintenanceUntil: instance.maintenanceUntil,
      agentId: instance.agentId,
      tags: instance.tags.map((t: any) => ({
        id: t.id,
        key: t.key,
        value: t.value,
      })),
      rules: instance.rules.map((r: any) => r.getProps()),
      organizationId: instance.organizationId,
      workspaceId: instance.workspaceId,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
    };
  }
}
