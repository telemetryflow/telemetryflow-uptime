import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeletePredictionModelCommand } from "./DeletePredictionModel.command";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";

@CommandHandler(DeletePredictionModelCommand)
export class DeletePredictionModelHandler implements ICommandHandler<DeletePredictionModelCommand> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(command: DeletePredictionModelCommand): Promise<void> {
    const model = await this.modelRepo.findById(command.id, command.organizationId);
    if (!model) throw new NotFoundException(`PredictionModel ${command.id} not found`);
    await this.modelRepo.delete(command.id, command.organizationId);
  }
}
