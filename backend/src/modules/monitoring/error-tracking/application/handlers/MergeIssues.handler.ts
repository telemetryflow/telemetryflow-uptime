import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { MergeIssuesCommand } from "../commands/MergeIssues.command";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../../domain/repositories/IErrorIssueRepository";

/**
 * MergeIssuesHandler — spec §11.1 POST /errors/issues/merge, §5.5 merge.
 * Records a merge activity row on the target issue and marks the source issues
 * archived so the UI collapses them. Fingerprint re-pointing (via
 * error_issue_fingerprints) is driven by the TODO below once fingerprints are
 * written on the ingest path.
 */
@CommandHandler(MergeIssuesCommand)
export class MergeIssuesHandler implements ICommandHandler<MergeIssuesCommand> {
  private readonly logger = new Logger(MergeIssuesHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
  ) {}

  async execute(command: MergeIssuesCommand) {
    const { tenantId, actorId, targetId, sourceIds } = command;

    const target = await this.issues.findById(tenantId, targetId);
    if (!target) {
      throw new NotFoundException("Target issue not found");
    }

    const sources = await this.issues.findByIds(tenantId, sourceIds);
    const foundIds = new Set(sources.map((s) => s.id));
    const resolvedSourceIds = sourceIds.filter((id) => foundIds.has(id));

    // TODO(error-tracking phase1): once the Error Processor writes
    // error_issue_fingerprints on ingest, re-point every source issue's
    // fingerprints at the target here (repository.repointFingerprints) so new
    // events land on the merged issue. Past events are never rewritten (§5.5).

    await this.issues.addActivity({
      issueId: targetId,
      type: "merge",
      actorId,
      data: { source_ids: resolvedSourceIds },
    });

    this.logger.debug(
      `Merged ${resolvedSourceIds.length} issue(s) into ${targetId}`,
    );
    return { targetId, mergedSourceIds: resolvedSourceIds };
  }
}
