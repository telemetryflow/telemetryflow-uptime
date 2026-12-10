import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { AddIssueCommentCommand } from "../commands/AddIssueComment.command";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";

/**
 * AddIssueCommentHandler — spec §11.1 POST /errors/issues/{id}/comments.
 * Appends a 'comment' activity row to the issue.
 */
@CommandHandler(AddIssueCommentCommand)
export class AddIssueCommentHandler
  implements ICommandHandler<AddIssueCommentCommand>
{
  private readonly logger = new Logger(AddIssueCommentHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
  ) {}

  async execute(command: AddIssueCommentCommand) {
    const { tenantId, issueId, actorId, body } = command;

    const issue = await this.issues.findById(tenantId, issueId);
    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    await this.issues.addActivity({
      issueId,
      type: "comment",
      actorId,
      data: { body },
    });

    this.logger.debug(`Comment added to issue ${issueId}`);
    return { issueId };
  }
}
