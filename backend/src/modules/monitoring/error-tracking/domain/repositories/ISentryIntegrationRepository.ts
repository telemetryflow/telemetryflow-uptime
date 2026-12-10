import { ErrorSentryIntegrationEntity } from "../../infrastructure/persistence/entities/ErrorSentryIntegration.entity";

export const SENTRY_INTEGRATION_REPOSITORY = "SENTRY_INTEGRATION_REPOSITORY";

/** Fields accepted when upserting the Sentry integration (spec §14.2). */
export interface UpsertSentryIntegrationInput {
  tenantId: string;
  workspaceId: string;
  sentryOrgSlug?: string | null;
  sentryBaseUrl?: string | null;
  /** Only written when provided; omitting it keeps the existing secret. */
  webhookSecret?: string | null;
  projectMap?: Record<string, string>;
  enabled?: boolean;
}

/**
 * PostgreSQL repository for the per-tenant Sentry integration (spec §14.2).
 * The webhook receiver is unauthenticated and cross-tenant, so it loads the
 * enabled set and identifies the tenant by which secret verifies the signature.
 */
export interface ISentryIntegrationRepository {
  findByTenant(tenantId: string): Promise<ErrorSentryIntegrationEntity | null>;
  /** All enabled integrations (for unauthenticated webhook signature matching). */
  findAllEnabled(): Promise<ErrorSentryIntegrationEntity[]>;
  /** Create or update by (tenantId, workspaceId); auto-generates a secret on create. */
  upsert(
    input: UpsertSentryIntegrationInput,
  ): Promise<ErrorSentryIntegrationEntity>;
}
