/**
 * Cardinality — write-side command handlers (Wave 4).
 *
 * Approve / reject re-derive the recommendation SERVER-SIDE (never trusting the
 * client for the tier move or cost) and record an audited decision in
 * `cardinality_changes`. Nothing is applied to ClickHouse (Wave 5).
 */
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, BadRequestException } from "@nestjs/common";
import {
  CARDINALITY_READ_REPOSITORY,
  type ICardinalityReadRepository,
} from "../../domain/repositories/ICardinalityReadRepository";
import {
  CARDINALITY_CHANGE_REPOSITORY,
  type ICardinalityChangeRepository,
} from "../../domain/repositories/ICardinalityChangeRepository";
import {
  ApproveCardinalityRecommendationCommand,
  RejectCardinalityRecommendationCommand,
  ApplyCardinalityChangeCommand,
} from "../commands/CardinalityCommands";
import { CardinalityDdlExecutorService } from "../services/CardinalityDdlExecutor.service";

@CommandHandler(ApproveCardinalityRecommendationCommand)
export class ApproveCardinalityRecommendationHandler
  implements ICommandHandler<ApproveCardinalityRecommendationCommand>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly readRepo: ICardinalityReadRepository,
    @Inject(CARDINALITY_CHANGE_REPOSITORY)
    private readonly changeRepo: ICardinalityChangeRepository,
  ) {}

  async execute(command: ApproveCardinalityRecommendationCommand) {
    const rec = await this.readRepo.getRecommendationForColumn(
      command.organizationId,
      command.tableName,
      command.columnName,
      command.from,
      command.to,
    );
    if (!rec) {
      throw new BadRequestException(
        `No active recommendation for ${command.tableName}.${command.columnName}`,
      );
    }
    if (rec.sustained === false) {
      throw new BadRequestException(
        `Recommendation not yet sustained — ${rec.hysteresisReason ?? "awaiting a steady signal"}`,
      );
    }
    return this.changeRepo.recordDecision({
      organizationId: command.organizationId,
      approvedBy: command.userId,
      tableName: rec.tableName,
      columnName: rec.columnName,
      beforeTier: rec.currentTier,
      afterTier: rec.recommendedTier,
      costEstimate: rec.costEstimate ?? null,
      status: "approved",
    });
  }
}

@CommandHandler(RejectCardinalityRecommendationCommand)
export class RejectCardinalityRecommendationHandler
  implements ICommandHandler<RejectCardinalityRecommendationCommand>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly readRepo: ICardinalityReadRepository,
    @Inject(CARDINALITY_CHANGE_REPOSITORY)
    private readonly changeRepo: ICardinalityChangeRepository,
  ) {}

  async execute(command: RejectCardinalityRecommendationCommand) {
    const rec = await this.readRepo.getRecommendationForColumn(
      command.organizationId,
      command.tableName,
      command.columnName,
      command.from,
      command.to,
    );
    if (!rec) {
      throw new BadRequestException(
        `No active recommendation for ${command.tableName}.${command.columnName}`,
      );
    }
    return this.changeRepo.recordDecision({
      organizationId: command.organizationId,
      approvedBy: command.userId,
      tableName: rec.tableName,
      columnName: rec.columnName,
      beforeTier: rec.currentTier,
      afterTier: rec.recommendedTier,
      costEstimate: rec.costEstimate ?? null,
      status: "rejected",
    });
  }
}

@CommandHandler(ApplyCardinalityChangeCommand)
export class ApplyCardinalityChangeHandler
  implements ICommandHandler<ApplyCardinalityChangeCommand>
{
  constructor(private readonly executor: CardinalityDdlExecutorService) {}

  async execute(command: ApplyCardinalityChangeCommand) {
    try {
      return await this.executor.executeApprovedChange(
        command.organizationId,
        command.changeId,
        command.dryRun,
      );
    } catch (error) {
      // No approved/pending row, unregistered column, or unsupported (key-tier)
      // move → a client-facing 400, not a 500.
      throw new BadRequestException(
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}

export const CardinalityWriteCommandHandlers = [
  ApproveCardinalityRecommendationHandler,
  RejectCardinalityRecommendationHandler,
  ApplyCardinalityChangeHandler,
];
