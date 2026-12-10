import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateRecommendationStatusCommand } from "./UpdateRecommendationStatus.command";
import { COST_RECOMMENDATION_REPOSITORY, type ICostRecommendationRepository } from "../../domain/repositories/ICostRecommendationRepository";

@CommandHandler(UpdateRecommendationStatusCommand)
export class UpdateRecommendationStatusHandler implements ICommandHandler<UpdateRecommendationStatusCommand> {
  constructor(@Inject(COST_RECOMMENDATION_REPOSITORY) private readonly repo: ICostRecommendationRepository) {}

  async execute(cmd: UpdateRecommendationStatusCommand) {
    const rec = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!rec) throw new NotFoundException("Cost recommendation not found");
    rec.updateStatus(cmd.status);
    return this.repo.update(rec);
  }
}
