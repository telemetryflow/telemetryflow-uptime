export class CloudAccountDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  provider: string;
  accountIdentifier?: string;
  syncConfig: Record<string, any>;
  status: string;
  lastSyncAt?: Date;
  lastSyncError?: string;
  consecutiveSyncFailures: number;
  isEnabled: boolean;
  credentialsConfigured: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Minimal shape consumed by {@link toCloudAccountDto} (the aggregate's getters). */
interface CloudAccountLike {
  id: string;
  organizationId: string;
  workspaceId?: string;
  name: string;
  provider: string;
  accountIdentifier?: string;
  credentials?: Record<string, any>;
  syncConfig: Record<string, any>;
  status: string;
  lastSyncAt?: Date;
  lastSyncError?: string;
  consecutiveSyncFailures: number;
  isEnabled: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Map a CloudAccount aggregate to its safe read DTO. The encrypted `credentials`
 * blob is NEVER exposed in API responses — only a boolean indicating whether
 * credentials have been configured. Provider secrets stay server-side.
 */
export function toCloudAccountDto(account: CloudAccountLike): CloudAccountDto {
  return {
    id: account.id,
    organizationId: account.organizationId,
    workspaceId: account.workspaceId,
    name: account.name,
    provider: account.provider,
    accountIdentifier: account.accountIdentifier,
    syncConfig: account.syncConfig,
    status: account.status,
    lastSyncAt: account.lastSyncAt,
    lastSyncError: account.lastSyncError,
    consecutiveSyncFailures: account.consecutiveSyncFailures,
    isEnabled: account.isEnabled,
    credentialsConfigured: Boolean(account.credentials?.encrypted),
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}
