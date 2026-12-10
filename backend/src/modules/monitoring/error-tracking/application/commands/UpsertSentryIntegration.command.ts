/**
 * UpsertSentryIntegrationCommand — spec §14.2 PUT /errors/integrations/sentry.
 * Creates or updates the per-tenant Sentry integration. A webhook signing
 * secret is auto-generated on create when none is supplied.
 */
export class UpsertSentryIntegrationCommand {
  constructor(
    public readonly tenantId: string,
    public readonly workspaceId: string,
    public readonly changes: {
      sentryOrgSlug?: string | null;
      sentryBaseUrl?: string | null;
      webhookSecret?: string | null;
      projectMap?: Record<string, string>;
      enabled?: boolean;
    },
  ) {}
}
