import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { CreatePredictionModelCommand } from "./CreatePredictionModel.command";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";
import { PredictionModel } from "../../domain/aggregates/PredictionModel";

@CommandHandler(CreatePredictionModelCommand)
export class CreatePredictionModelHandler implements ICommandHandler<CreatePredictionModelCommand> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(command: CreatePredictionModelCommand) {
    const model = new PredictionModel({
      id: uuidv4(),
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      name: command.name,
      description: command.description,
      resourceType: command.resourceType as any,
      algorithm: command.algorithm as any,
      horizons: command.horizons as any,
      lookbackMultiplier: command.lookbackMultiplier,
      alertThreshold: command.alertThreshold,
      holtWintersConfig: command.holtWintersConfig,
      notificationChannelIds: command.notificationChannelIds ?? [],
      isEnabled: true,
      state: "initializing",
    });

    return await this.modelRepo.save(model);
  }
}
