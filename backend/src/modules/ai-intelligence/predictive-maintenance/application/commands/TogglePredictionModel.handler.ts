import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { TogglePredictionModelCommand } from "./TogglePredictionModel.command";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";

@CommandHandler(TogglePredictionModelCommand)
export class TogglePredictionModelHandler implements ICommandHandler<TogglePredictionModelCommand> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(command: TogglePredictionModelCommand) {
    const model = await this.modelRepo.findById(command.id, command.organizationId);
    if (!model) throw new NotFoundException(`PredictionModel ${command.id} not found`);

    if (command.enabled) {
      model.enable();
    } else {
      model.disable();
    }

    return await this.modelRepo.update(model);
  }
}
