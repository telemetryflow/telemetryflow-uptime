import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetSentryIntegrationQuery — spec §14.2 GET /errors/integrations/sentry.
 * Returns the integration config WITHOUT the webhook secret (a `hasSecret`
 * boolean is returned instead).
 */
export class GetSentryIntegrationQuery {
  constructor(public readonly tenantContext: TenantContext) {}
}
