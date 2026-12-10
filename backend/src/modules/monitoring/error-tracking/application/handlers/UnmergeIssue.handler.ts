import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { UnmergeIssueCommand } from "../commands/UnmergeIssue.command";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";

/**
 * UnmergeIssueHandler — spec §11.1 POST /errors/issues/{id}/unmerge, §5.5.
 * Records an unmerge activity row listing the fingerprints being split off.
 * Past aggregates are recomputed by query, never mutated.
 */
@CommandHandler(UnmergeIssueCommand)
export class UnmergeIssueHandler
  implements ICommandHandler<UnmergeIssueCommand>
{
  private readonly logger = new Logger(UnmergeIssueHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
  ) {}

  async execute(command: UnmergeIssueCommand) {
    const { tenantId, actorId, issueId, fingerprints } = command;

    const issue = await this.issues.findById(tenantId, issueId);
    if (!issue) {
      throw new NotFoundException("Issue not found");
    }

    // TODO(error-tracking phase1): create the new target issue and re-point the
    // given fingerprints to it (repository.repointFingerprints) once the Error
    // Processor owns error_issue_fingerprints. Here we only log the activity so
    // the user-facing contract + audit trail exist for Phase 1.

    await this.issues.addActivity({
      issueId,
      type: "unmerge",
      actorId,
      data: { fingerprints },
    });

    this.logger.debug(
      `Unmerge requested on ${issueId}: ${fingerprints.length} fingerprint(s)`,
    );
    return { issueId, fingerprints };
  }
}
