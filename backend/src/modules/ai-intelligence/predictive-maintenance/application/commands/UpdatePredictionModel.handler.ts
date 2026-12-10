import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdatePredictionModelCommand } from "./UpdatePredictionModel.command";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";

@CommandHandler(UpdatePredictionModelCommand)
export class UpdatePredictionModelHandler implements ICommandHandler<UpdatePredictionModelCommand> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(command: UpdatePredictionModelCommand) {
    const model = await this.modelRepo.findById(command.id, command.organizationId);
    if (!model) throw new NotFoundException(`PredictionModel ${command.id} not found`);

    model.update({
      name: command.name,
      description: command.description,
      algorithm: command.algorithm as any,
      horizons: command.horizons as any,
      lookbackMultiplier: command.lookbackMultiplier,
      alertThreshold: command.alertThreshold,
      holtWintersConfig: command.holtWintersConfig,
      notificationChannelIds: command.notificationChannelIds,
    });

    return await this.modelRepo.update(model);
  }
}
