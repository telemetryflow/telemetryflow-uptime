import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { UpsertSentryIntegrationCommand } from "../commands/UpsertSentryIntegration.command";
import {
  ISentryIntegrationRepository,
  SENTRY_INTEGRATION_REPOSITORY,
} from "../../domain/repositories/ISentryIntegrationRepository";

/**
 * UpsertSentryIntegrationHandler — spec §14.2 PUT /errors/integrations/sentry.
 * Creates/updates the integration and returns the config WITHOUT the secret
 * (only whether one is set).
 */
@CommandHandler(UpsertSentryIntegrationCommand)
export class UpsertSentryIntegrationHandler
  implements ICommandHandler<UpsertSentryIntegrationCommand>
{
  private readonly logger = new Logger(UpsertSentryIntegrationHandler.name);

  constructor(
    @Inject(SENTRY_INTEGRATION_REPOSITORY)
    private readonly integrations: ISentryIntegrationRepository,
  ) {}

  async execute(command: UpsertSentryIntegrationCommand) {
    const saved = await this.integrations.upsert({
      tenantId: command.tenantId,
      workspaceId: command.workspaceId,
      sentryOrgSlug: command.changes.sentryOrgSlug,
      sentryBaseUrl: command.changes.sentryBaseUrl,
      webhookSecret: command.changes.webhookSecret ?? undefined,
      projectMap: command.changes.projectMap,
      enabled: command.changes.enabled,
    });

    this.logger.debug(`Sentry integration upserted for ${command.tenantId}`);
    return {
      data: {
        enabled: saved.enabled,
        sentry_org_slug: saved.sentryOrgSlug,
        sentry_base_url: saved.sentryBaseUrl,
        project_map: saved.projectMap ?? {},
        has_secret: Boolean(saved.webhookSecret),
      },
    };
  }
}
