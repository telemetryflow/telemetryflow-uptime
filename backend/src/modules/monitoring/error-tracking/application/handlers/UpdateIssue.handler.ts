import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { UpdateIssueCommand } from "../commands/UpdateIssue.command";
import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
  IssueStatePatch,
} from "../../domain/repositories/IErrorIssueRepository";
import { IssueState } from "../../infrastructure/persistence/entities";
import {
  IssueStateChangedEvent,
  IssueAssignedEvent,
  IssueRegressedEvent,
} from "../../domain/events";

/**
 * UpdateIssueHandler — spec §11.1 PATCH /errors/issues/{id}.
 * Writes PG state + an error_issue_activity row and publishes the §7.3 domain
 * events for the transitions that actually happened (IssueStateChanged,
 * IssueAssigned, and IssueRegressed when the new state is 'regressed').
 */
@CommandHandler(UpdateIssueCommand)
export class UpdateIssueHandler implements ICommandHandler<UpdateIssueCommand> {
  private readonly logger = new Logger(UpdateIssueHandler.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateIssueCommand) {
    const { tenantId, issueId, actorId, changes } = command;

    const existing = await this.issues.findById(tenantId, issueId);
    if (!existing) {
      throw new NotFoundException("Issue not found");
    }

    const fromState = existing.state;

    const patch: IssueStatePatch = {
      ...(changes.state !== undefined ? { state: changes.state } : {}),
      ...(changes.assigneeId !== undefined
        ? { assigneeId: changes.assigneeId }
        : {}),
      ...(changes.assigneeTeamId !== undefined
        ? { assigneeTeamId: changes.assigneeTeamId }
        : {}),
      ...(changes.priority !== undefined ? { priority: changes.priority } : {}),
      ...(changes.ignoreUntil !== undefined
        ? { ignoreUntil: changes.ignoreUntil ? new Date(changes.ignoreUntil) : null }
        : {}),
      ...(changes.ignoreUntilCount !== undefined
        ? { ignoreUntilCount: changes.ignoreUntilCount }
        : {}),
      ...(changes.resolvedInRelease !== undefined
        ? { resolvedInRelease: changes.resolvedInRelease }
        : {}),
    };

    // Stamp resolved_at when transitioning into the resolved state.
    if (changes.state === IssueState.RESOLVED) {
      patch.resolvedAt = new Date();
    }

    const updated = await this.issues.applyStatePatch(tenantId, issueId, patch);
    if (!updated) {
      throw new NotFoundException("Issue not found");
    }

    const stateChanged =
      changes.state !== undefined && changes.state !== fromState;
    const assigneeChanged = changes.assigneeId !== undefined;

    if (stateChanged) {
      await this.issues.addActivity({
        issueId,
        type: "state_change",
        actorId,
        data: { from: fromState, to: changes.state },
      });
      this.eventBus.publish(
        new IssueStateChangedEvent(
          issueId,
          tenantId,
          fromState,
          changes.state as string,
          actorId,
        ),
      );
      if (changes.state === IssueState.REGRESSED) {
        this.eventBus.publish(
          new IssueRegressedEvent(
            issueId,
            tenantId,
            existing.resolvedInRelease,
            changes.resolvedInRelease ?? null,
          ),
        );
      }
    }

    if (assigneeChanged) {
      await this.issues.addActivity({
        issueId,
        type: "assign",
        actorId,
        data: {
          assignee_id: changes.assigneeId,
          assignee_team_id: changes.assigneeTeamId ?? null,
        },
      });
      this.eventBus.publish(
        new IssueAssignedEvent(
          issueId,
          tenantId,
          changes.assigneeId ?? null,
          changes.assigneeTeamId ?? null,
          actorId,
        ),
      );
    }

    this.logger.debug(`Issue ${issueId} updated (stateChanged=${stateChanged})`);
    return { id: updated.id, state: updated.state };
  }
}
