import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import {
  Inject,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { UpdateReportDefinitionCommand } from "../commands";
import { ReportDefinitionResponseDto } from "../dto";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";
import {
  ReportType,
  ReportSchedule,
  ReportFormat,
} from "../../domain/value-objects";

@CommandHandler(UpdateReportDefinitionCommand)
export class UpdateReportDefinitionHandler implements ICommandHandler<UpdateReportDefinitionCommand> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
  ) {}

  async execute(
    command: UpdateReportDefinitionCommand,
  ): Promise<ReportDefinitionResponseDto> {
    const definition = await this.reportDefinitionRepository.findById(
      command.id,
    );

    if (!definition) {
      throw new NotFoundException("Report definition not found");
    }

    if (definition.getOrganizationId() !== command.organizationId) {
      throw new ForbiddenException("Access denied");
    }

    // Check for duplicate name if name is being changed
    if (command.name && command.name !== definition.getName()) {
      const exists = await this.reportDefinitionRepository.existsByName(
        command.organizationId,
        command.name,
        command.id,
      );

      if (exists) {
        throw new BadRequestException(
          `Report definition with name '${command.name}' already exists`,
        );
      }
    }

    definition.update({
      name: command.name,
      description: command.description,
      type: command.type as ReportType,
      sections: command.sections,
      schedule: command.schedule as ReportSchedule,
      scheduleConfig: command.scheduleConfig,
      format: command.format as ReportFormat,
      recipients: command.recipients,
      notificationChannelIds: command.notificationChannelIds,
      filters: command.filters,
    });

    // Handle enable/disable toggle
    if (command.enabled !== undefined) {
      if (command.enabled) {
        definition.enable();
      } else {
        definition.disable();
      }
    }

    await this.reportDefinitionRepository.save(definition);

    return ReportDefinitionResponseDto.fromDomain(definition);
  }
}
