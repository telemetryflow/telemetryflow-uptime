import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { GenerateReportCommand } from "../commands";
import { ReportExecutionResponseDto } from "../dto";
import { ReportEngineService } from "../services";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
} from "../../domain/repositories/IReportExecutionRepository";
import { ReportExecutionEntity } from "../../infrastructure/entities";
import { ReportFailedEvent } from "../../domain/events";
import { ReportSchedule } from "../../domain/value-objects";

@CommandHandler(GenerateReportCommand)
export class GenerateReportHandler implements ICommandHandler<GenerateReportCommand> {
  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
    private readonly reportEngineService: ReportEngineService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: GenerateReportCommand,
  ): Promise<ReportExecutionResponseDto> {
    const definition = await this.reportDefinitionRepository.findById(
      command.reportDefinitionId,
    );

    // A definition of another organization reads as not found.
    if (
      !definition ||
      definition.getOrganizationId() !== command.organizationId
    ) {
      throw new NotFoundException("Report definition not found");
    }

    // Calculate period if not provided
    let periodStart = command.periodStart;
    let periodEnd = command.periodEnd;

    if (!periodStart || !periodEnd) {
      periodEnd = new Date();
      const schedule = definition.getSchedule();

      switch (schedule) {
        case ReportSchedule.DAILY:
          periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
          break;
        case ReportSchedule.WEEKLY:
          periodStart = new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case ReportSchedule.MONTHLY:
          periodStart = new Date(
            periodEnd.getTime() - 30 * 24 * 60 * 60 * 1000,
          );
          break;
        default:
          // ON_DEMAND defaults to last 24 hours
          periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
          break;
      }
    }

    // Create execution record
    const execution = new ReportExecutionEntity();
    execution.id = uuidv4();
    execution.reportDefinitionId = command.reportDefinitionId;
    execution.organizationId = command.organizationId;
    execution.status = "running";
    execution.periodStart = periodStart;
    execution.periodEnd = periodEnd;
    execution.result = null;
    execution.summary = null;
    execution.error = null;
    execution.executionTimeMs = null;
    execution.triggeredBy = command.triggeredBy;
    execution.triggeredByUser = command.triggeredByUser || null;
    execution.createdAt = new Date();

    await this.reportExecutionRepository.save(execution);

    const startTime = Date.now();

    try {
      const result = await this.reportEngineService.generateReport(
        command.organizationId,
        definition.getSections(),
        periodStart,
        periodEnd,
        definition.getFilters(),
      );

      const executionTimeMs = Date.now() - startTime;

      execution.result = result as unknown as Record<string, unknown>;

      // Build proper ReportSummary (matches frontend ReportSummary type)
      const allMetrics = result.sections.flatMap((s) => s.metrics);
      const totalMetrics = allMetrics.length;

      // Pick highlight: prefer uptime/error-rate, fall back to first metric
      const highlight =
        allMetrics.find((m) => m.label.toLowerCase().includes("uptime")) ||
        allMetrics.find((m) => m.label.toLowerCase().includes("cpu")) ||
        allMetrics[0];

      // Overall status is driven by the highlight metric so the banner is
      // coherent (e.g. "99.58% Uptime → WARNING" not "CRITICAL" because an
      // unrelated secondary metric crossed a threshold).
      // Fall back to aggregate only when no highlight exists.
      const overallStatus: "good" | "warning" | "critical" =
        (highlight?.status as "good" | "warning" | "critical" | undefined) ??
        (allMetrics.some((m) => m.status === "critical")
          ? "critical"
          : allMetrics.some((m) => m.status === "warning")
            ? "warning"
            : "good");

      execution.summary = {
        totalMetrics,
        highlightValue: highlight?.value ?? 0,
        highlightLabel: highlight?.label ?? "Metrics",
        highlightUnit: highlight?.unit ?? "",
        status: overallStatus,
      };
      execution.status = "completed";
      execution.executionTimeMs = executionTimeMs;

      // Record generation on aggregate and publish events
      definition.recordGeneration(
        execution.id,
        periodStart,
        periodEnd,
        executionTimeMs,
      );

      for (const event of definition.domainEvents) {
        this.eventBus.publish(event);
      }
      definition.clearEvents();
    } catch (error) {
      const executionTimeMs = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      execution.status = "failed";
      execution.error = errorMessage;
      execution.executionTimeMs = executionTimeMs;

      this.eventBus.publish(
        new ReportFailedEvent(
          execution.id,
          command.reportDefinitionId,
          command.organizationId,
          errorMessage,
        ),
      );
    }

    await this.reportExecutionRepository.save(execution);

    return ReportExecutionResponseDto.fromEntity(execution);
  }
}
