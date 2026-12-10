import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, ForbiddenException } from "@nestjs/common";
import { DeleteReportDefinitionCommand } from "../commands";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";

@CommandHandler(DeleteReportDefinitionCommand)
export class DeleteReportDefinitionHandler implements ICommandHandler<DeleteReportDefinitionCommand> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
  ) {}

  async execute(command: DeleteReportDefinitionCommand): Promise<void> {
    const definition = await this.reportDefinitionRepository.findById(
      command.id,
    );

    if (!definition) {
      throw new NotFoundException("Report definition not found");
    }

    if (definition.getOrganizationId() !== command.organizationId) {
      throw new ForbiddenException("Access denied");
    }

    await this.reportDefinitionRepository.delete(command.id);
  }
}
