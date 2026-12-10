import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, LessThan } from "typeorm";
import { AwsCredentialTypeOrmEntity } from "./aws-credential.typeorm-entity";
import { AwsCredential } from "../../../domain/entities/aws-credential.entity";

@Injectable()
export class AwsCredentialTypeOrmRepository {
  constructor(
    @InjectRepository(AwsCredentialTypeOrmEntity)
    private readonly repo: Repository<AwsCredentialTypeOrmEntity>,
  ) {}

  async findById(id: string): Promise<AwsCredential | null> {
    const entity = await this.repo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrgAndName(
    organizationId: string,
    credentialName: string,
  ): Promise<AwsCredential | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, credentialName, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrganization(organizationId: string): Promise<AwsCredential[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findDefault(organizationId: string): Promise<AwsCredential | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, isDefault: true, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findStale(
    organizationId: string,
    staleAfterMs: number = 60 * 60 * 1000, // 1 hour default
  ): Promise<AwsCredential[]> {
    const staleDate = new Date(Date.now() - staleAfterMs);
    const entities = await this.repo.find({
      where: {
        organizationId,
        deletedAt: IsNull(),
        isValid: true,
        lastValidatedAt: LessThan(staleDate),
      },
    });

    // Also include credentials that have never been validated
    const neverValidated = await this.repo.find({
      where: {
        organizationId,
        deletedAt: IsNull(),
        isValid: true,
        lastValidatedAt: IsNull(),
      },
    });

    return [...entities, ...neverValidated]
      .filter(
        (e, i, arr) => arr.findIndex((x) => x.id === e.id) === i, // deduplicate
      )
      .map((e) => this.toDomain(e));
  }

  async save(credential: AwsCredential): Promise<AwsCredential> {
    const entity = this.toEntity(credential);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async countByOrganization(organizationId: string): Promise<number> {
    return this.repo.count({ where: { organizationId, deletedAt: IsNull() } });
  }

  private toDomain(entity: AwsCredentialTypeOrmEntity): AwsCredential {
    return AwsCredential.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      credentialName: entity.credentialName,
      awsRegion: entity.awsRegion,
      accessKeyId: entity.accessKeyId,
      encryptedSecretAccessKey: entity.encryptedSecretAccessKey,
      roleArn: entity.roleArn ?? undefined,
      externalId: entity.externalId ?? undefined,
      isValid: entity.isValid,
      lastValidatedAt: entity.lastValidatedAt ?? undefined,
      awsAccountId: entity.awsAccountId ?? undefined,
      awsUserArn: entity.awsUserArn ?? undefined,
      isDefault: entity.isDefault,
      tags: entity.tags,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? undefined,
    });
  }

  private toEntity(domain: AwsCredential): AwsCredentialTypeOrmEntity {
    const entity = new AwsCredentialTypeOrmEntity();
    entity.id = domain.id;
    entity.organizationId = domain.organizationId;
    entity.workspaceId = domain.workspaceId ?? null;
    entity.credentialName = domain.credentialName;
    entity.awsRegion = domain.awsRegion;
    entity.accessKeyId = domain.accessKeyId;
    entity.encryptedSecretAccessKey = domain.encryptedSecretAccessKey;
    entity.roleArn = domain.roleArn ?? null;
    entity.externalId = domain.externalId ?? null;
    entity.isValid = domain.isValid;
    entity.lastValidatedAt = domain.lastValidatedAt ?? null;
    entity.awsAccountId = domain.awsAccountId ?? null;
    entity.awsUserArn = domain.awsUserArn ?? null;
    entity.isDefault = domain.isDefault;
    entity.tags = domain.tags;
    entity.createdAt = domain.createdAt;
    entity.updatedAt = domain.updatedAt;
    entity.deletedAt = domain.deletedAt ?? null;
    return entity;
  }
}
