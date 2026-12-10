import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException } from "@nestjs/common";
import { CreateReportDefinitionCommand } from "../commands";
import { ReportDefinitionResponseDto } from "../dto";
import { ReportDefinition } from "../../domain/aggregates";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";
import {
  ReportType,
  ReportSchedule,
  ReportFormat,
} from "../../domain/value-objects";

@CommandHandler(CreateReportDefinitionCommand)
export class CreateReportDefinitionHandler implements ICommandHandler<CreateReportDefinitionCommand> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: CreateReportDefinitionCommand,
  ): Promise<ReportDefinitionResponseDto> {
    // Check for duplicate name
    const exists = await this.reportDefinitionRepository.existsByName(
      command.organizationId,
      command.name,
    );

    if (exists) {
      throw new BadRequestException(
        `Report definition with name '${command.name}' already exists`,
      );
    }

    // Create report definition aggregate
    const definition = ReportDefinition.create({
      organizationId: command.organizationId,
      name: command.name,
      createdBy: command.createdBy,
      description: command.description,
      type: command.type as ReportType,
      sections: command.sections,
      schedule: command.schedule as ReportSchedule,
      scheduleConfig: command.scheduleConfig,
      format: command.format as ReportFormat,
      recipients: command.recipients,
      notificationChannelIds: command.notificationChannelIds,
      filters: command.filters,
      workspaceId: command.workspaceId,
    });

    await this.reportDefinitionRepository.save(definition);

    // Publish domain events
    for (const event of definition.domainEvents) {
      this.eventBus.publish(event);
    }
    definition.clearEvents();

    return ReportDefinitionResponseDto.fromDomain(definition);
  }
}
