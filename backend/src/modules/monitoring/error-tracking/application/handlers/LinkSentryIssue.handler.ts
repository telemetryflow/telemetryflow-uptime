import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { LinkSentryIssueCommand } from "../commands/LinkSentryIssue.command";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";

/**
 * LinkSentryIssueHandler — spec §14.2 (linked issues OTLP ↔ Sentry).
 * Appends the Sentry external link to the resolved TFO issue (idempotent on
 * source+id) and records an `external_link` activity row. Returns { linked }.
 */
@CommandHandler(LinkSentryIssueCommand)
export class LinkSentryIssueHandler
  implements ICommandHandler<LinkSentryIssueCommand>
{
  private readonly logger = new Logger(LinkSentryIssueHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
  ) {}

  async execute(command: LinkSentryIssueCommand) {
    const { tenantId, issueId, sentryIssueId, sentryUrl } = command;

    const linked = await this.issues.appendExternalLink(tenantId, issueId, {
      source: "sentry",
      id: sentryIssueId,
      url: sentryUrl,
    });

    if (!linked) {
      this.logger.warn(`LinkSentryIssue: issue ${issueId} not found`);
      return { linked: false };
    }

    await this.issues.addActivity({
      issueId,
      type: "external_link",
      actorId: null,
      data: { source: "sentry", id: sentryIssueId, url: sentryUrl },
    });

    this.logger.debug(`Linked Sentry issue ${sentryIssueId} -> ${issueId}`);
    return { linked: true, issueId };
  }
}
