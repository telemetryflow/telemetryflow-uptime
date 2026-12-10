import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomBytes } from "crypto";
import {
  ISentryIntegrationRepository,
  SENTRY_INTEGRATION_REPOSITORY,
  UpsertSentryIntegrationInput,
} from "../../domain/repositories/ISentryIntegrationRepository";
import { ErrorSentryIntegrationEntity } from "./entities";

/**
 * PostgreSQL repository for the Sentry integration row (spec §14.2). On create,
 * a webhook signing secret is generated if the caller did not provide one, so
 * the operator can paste it into the Sentry Integration configuration.
 */
@Injectable()
export class SentryIntegrationRepository
  implements ISentryIntegrationRepository
{
  private readonly logger = new Logger(SentryIntegrationRepository.name);

  constructor(
    @InjectRepository(ErrorSentryIntegrationEntity)
    private readonly integrations: Repository<ErrorSentryIntegrationEntity>,
  ) {}

  async findByTenant(
    tenantId: string,
  ): Promise<ErrorSentryIntegrationEntity | null> {
    return this.integrations.findOne({ where: { tenantId } });
  }

  async findAllEnabled(): Promise<ErrorSentryIntegrationEntity[]> {
    return this.integrations.find({ where: { enabled: true } });
  }

  async upsert(
    input: UpsertSentryIntegrationInput,
  ): Promise<ErrorSentryIntegrationEntity> {
    const existing = await this.integrations.findOne({
      where: { tenantId: input.tenantId, workspaceId: input.workspaceId },
    });

    if (existing) {
      const next = this.integrations.merge(this.integrations.create(existing), {
        ...(input.sentryOrgSlug !== undefined
          ? { sentryOrgSlug: input.sentryOrgSlug }
          : {}),
        ...(input.sentryBaseUrl !== undefined
          ? { sentryBaseUrl: input.sentryBaseUrl }
          : {}),
        ...(input.webhookSecret
          ? { webhookSecret: input.webhookSecret }
          : {}),
        ...(input.projectMap !== undefined
          ? { projectMap: input.projectMap }
          : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      });
      return this.integrations.save(next);
    }

    const created = this.integrations.create({
      tenantId: input.tenantId,
      workspaceId: input.workspaceId,
      sentryOrgSlug: input.sentryOrgSlug ?? null,
      sentryBaseUrl: input.sentryBaseUrl ?? null,
      // Generate a signing secret on create when none supplied.
      webhookSecret:
        input.webhookSecret && input.webhookSecret.length > 0
          ? input.webhookSecret
          : `whsec_${randomBytes(24).toString("hex")}`,
      projectMap: input.projectMap ?? {},
      enabled: input.enabled ?? false,
    });
    return this.integrations.save(created);
  }
}

export { SENTRY_INTEGRATION_REPOSITORY };
