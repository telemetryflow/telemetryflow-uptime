import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { CloudAccountEntity } from "../entities/CloudAccount.entity";
import type { ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { CloudAccount } from "../../domain/aggregates/CloudAccount";

@Injectable()
export class CloudAccountRepository implements ICloudAccountRepository {
  constructor(
    @InjectRepository(CloudAccountEntity)
    private readonly repo: Repository<CloudAccountEntity>,
  ) {}

  private toAggregate(e: CloudAccountEntity): CloudAccount {
    return new CloudAccount({
      id: e.id,
      organizationId: e.organizationId,
      workspaceId: e.workspaceId,
      name: e.name,
      provider: e.provider,
      accountIdentifier: e.accountIdentifier,
      credentials: e.credentials,
      syncConfig: e.syncConfig ?? {},
      status: e.status as any,
      lastSyncAt: e.lastSyncAt,
      lastSyncError: e.lastSyncError,
      consecutiveSyncFailures: e.consecutiveSyncFailures ?? 0,
      isEnabled: e.isEnabled,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      deletedAt: e.deletedAt,
    });
  }

  private toPartial(a: CloudAccount): Partial<CloudAccountEntity> {
    return {
      organizationId: a.organizationId,
      workspaceId: a.workspaceId,
      name: a.name,
      provider: a.provider,
      accountIdentifier: a.accountIdentifier,
      credentials: a.credentials,
      syncConfig: a.syncConfig,
      status: a.status,
      lastSyncAt: a.lastSyncAt,
      lastSyncError: a.lastSyncError,
      consecutiveSyncFailures: a.consecutiveSyncFailures,
      isEnabled: a.isEnabled,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<CloudAccount | null> {
    const e = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    return e ? this.toAggregate(e) : null;
  }

  async findAll(
    organizationId: string,
    page = 1,
    pageSize = 20,
    provider?: string,
    status?: string,
  ): Promise<{ items: CloudAccount[]; total: number }> {
    const where: any = { organizationId, deletedAt: IsNull() };
    if (provider) where.provider = provider;
    if (status) where.status = status;

    const [entities, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: "DESC" },
    });
    return { items: entities.map((e) => this.toAggregate(e)), total };
  }

  async findEnabled(organizationId?: string): Promise<CloudAccount[]> {
    const where: any = { isEnabled: true, deletedAt: IsNull() };
    if (organizationId) where.organizationId = organizationId;
    const entities = await this.repo.find({ where });
    return entities.map((e) => this.toAggregate(e));
  }

  async save(account: CloudAccount): Promise<CloudAccount> {
    const saved = await this.repo.save({
      ...this.toPartial(account),
      id: account.id || undefined,
    } as any);
    return this.toAggregate(saved);
  }

  async update(account: CloudAccount): Promise<CloudAccount> {
    await this.repo.update(account.id, this.toPartial(account));
    const updated = await this.repo.findOneOrFail({
      where: { id: account.id },
    });
    return this.toAggregate(updated);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
