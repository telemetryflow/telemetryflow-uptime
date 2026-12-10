import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, ForbiddenException } from "@nestjs/common";
import { DeleteReportExecutionCommand } from "../commands";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
} from "../../domain/repositories/IReportExecutionRepository";

@CommandHandler(DeleteReportExecutionCommand)
export class DeleteReportExecutionHandler implements ICommandHandler<DeleteReportExecutionCommand> {
  constructor(
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
  ) {}

  async execute(command: DeleteReportExecutionCommand): Promise<void> {
    const execution = await this.reportExecutionRepository.findById(command.id);

    if (!execution) {
      throw new NotFoundException("Report execution not found");
    }

    if (execution.organizationId !== command.organizationId) {
      throw new ForbiddenException("Access denied");
    }

    await this.reportExecutionRepository.delete(command.id);
  }
}
