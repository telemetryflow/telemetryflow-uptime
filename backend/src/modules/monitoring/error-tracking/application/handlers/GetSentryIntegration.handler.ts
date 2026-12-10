import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { GetSentryIntegrationQuery } from "../queries/GetSentryIntegration.query";
import {
  ISentryIntegrationRepository,
  SENTRY_INTEGRATION_REPOSITORY,
} from "../../domain/repositories/ISentryIntegrationRepository";

/**
 * GetSentryIntegrationHandler — spec §14.2 GET /errors/integrations/sentry.
 * Returns the config WITHOUT the webhook secret — only a `hasSecret` boolean,
 * so the signing secret is never exposed by the read API (spec §12 secrets).
 */
@QueryHandler(GetSentryIntegrationQuery)
export class GetSentryIntegrationHandler
  implements IQueryHandler<GetSentryIntegrationQuery>
{
  private readonly logger = new Logger(GetSentryIntegrationHandler.name);

  constructor(
    @Inject(SENTRY_INTEGRATION_REPOSITORY)
    private readonly integrations: ISentryIntegrationRepository,
  ) {}

  async execute(query: GetSentryIntegrationQuery) {
    const tenantId = query.tenantContext.organizationId;
    const row = await this.integrations.findByTenant(tenantId);

    if (!row) {
      return {
        data: {
          enabled: false,
          sentry_org_slug: null,
          sentry_base_url: null,
          project_map: {},
          has_secret: false,
        },
      };
    }

    return {
      data: {
        enabled: row.enabled,
        sentry_org_slug: row.sentryOrgSlug,
        sentry_base_url: row.sentryBaseUrl,
        project_map: row.projectMap ?? {},
        has_secret: Boolean(row.webhookSecret),
      },
    };
  }
}
