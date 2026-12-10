import type { CloudAccount } from "../aggregates/CloudAccount";

export const CLOUD_ACCOUNT_REPOSITORY = Symbol("CLOUD_ACCOUNT_REPOSITORY");

export interface ICloudAccountRepository {
  findById(id: string, organizationId: string): Promise<CloudAccount | null>;
  findAll(
    organizationId: string,
    page?: number,
    pageSize?: number,
    provider?: string,
    status?: string,
  ): Promise<{ items: CloudAccount[]; total: number }>;
  findEnabled(organizationId?: string): Promise<CloudAccount[]>;
  save(account: CloudAccount): Promise<CloudAccount>;
  update(account: CloudAccount): Promise<CloudAccount>;
  delete(id: string, organizationId: string): Promise<void>;
}
