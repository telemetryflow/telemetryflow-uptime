import { NotFoundException } from '@nestjs/common';
import { GenerateReportHandler } from '../GenerateReport.handler';
import { GenerateReportCommand } from '../../commands/GenerateReport.command';
import { ReportDefinition } from '../../../domain/aggregates/ReportDefinition';
import { ReportSchedule } from '../../../domain/value-objects';
import { IReportDefinitionRepository } from '../../../domain/repositories/IReportDefinitionRepository';
import { IReportExecutionRepository } from '../../../domain/repositories/IReportExecutionRepository';

const MINIMAL_METRIC = { label: 'Uptime', value: 99.5, unit: '%', status: 'good' };
const ENGINE_RESULT = { sections: [{ metrics: [MINIMAL_METRIC] }] };

function buildDefinition(schedule = ReportSchedule.ON_DEMAND): ReportDefinition {
  return ReportDefinition.create({
    organizationId: 'org-001',
    name: 'Test Report',
    createdBy: 'user-001',
    schedule,
  });
}

function buildMockDefRepo(definition: ReportDefinition | null): jest.Mocked<IReportDefinitionRepository> {
  return {
    findById: jest.fn().mockResolvedValue(definition),
    findByOrganization: jest.fn(),
    findEnabledBySchedule: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn(),
  };
}

function buildMockExecRepo(): jest.Mocked<IReportExecutionRepository> {
  return {
    findById: jest.fn(),
    findByDefinition: jest.fn(),
    findByOrganization: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    getStats: jest.fn(),
  };
}

function buildMockEngine(result: unknown = ENGINE_RESULT, shouldThrow = false) {
  return {
    generateReport: shouldThrow
      ? jest.fn().mockRejectedValue(new Error('Engine failure'))
      : jest.fn().mockResolvedValue(result),
  };
}

function buildMockEventBus() {
  return { publish: jest.fn() };
}

function buildCommand(overrides: Partial<GenerateReportCommand> = {}): GenerateReportCommand {
  return new GenerateReportCommand(
    overrides.reportDefinitionId ?? 'def-001',
    overrides.organizationId ?? 'org-001',
    overrides.triggeredBy ?? 'manual',
    overrides.triggeredByUser,
    overrides.periodStart,
    overrides.periodEnd,
  );
}

describe('GenerateReportHandler', () => {
  it('should throw NotFoundException when the definition does not exist', async () => {
    // Arrange
    const handler = new GenerateReportHandler(
      buildMockDefRepo(null),
      buildMockExecRepo(),
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );

    // Act & Assert
    await expect(handler.execute(buildCommand())).rejects.toThrow(NotFoundException);
  });

  it('should save the execution twice: once as running, once as completed', async () => {
    // Arrange
    const definition = buildDefinition();
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );

    // Act
    await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    expect(execRepo.save).toHaveBeenCalledTimes(2);
    const secondCall = execRepo.save.mock.calls[1][0] as any;
    expect(secondCall.status).toBe('completed');
  });

  it('should set status=failed and record error when engine throws', async () => {
    // Arrange
    const definition = buildDefinition();
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine(undefined, true) as any,
      buildMockEventBus() as any,
    );

    // Act
    const result = await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    expect(result.status).toBe('failed');
    expect(result.error).toBe('Engine failure');
  });

  it('should default period to last 24h for DAILY schedule', async () => {
    // Arrange
    const definition = buildDefinition(ReportSchedule.DAILY);
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );
    const before = Date.now();

    // Act
    await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    const savedExec = execRepo.save.mock.calls[0][0] as any;
    const diffMs = savedExec.periodEnd.getTime() - savedExec.periodStart.getTime();
    expect(diffMs).toBeCloseTo(24 * 60 * 60 * 1000, -3);
  });

  it('should default period to last 7 days for WEEKLY schedule', async () => {
    // Arrange
    const definition = buildDefinition(ReportSchedule.WEEKLY);
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );

    // Act
    await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    const savedExec = execRepo.save.mock.calls[0][0] as any;
    const diffMs = savedExec.periodEnd.getTime() - savedExec.periodStart.getTime();
    expect(diffMs).toBeCloseTo(7 * 24 * 60 * 60 * 1000, -3);
  });

  it('should default period to last 30 days for MONTHLY schedule', async () => {
    // Arrange
    const definition = buildDefinition(ReportSchedule.MONTHLY);
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );

    // Act
    await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    const savedExec = execRepo.save.mock.calls[0][0] as any;
    const diffMs = savedExec.periodEnd.getTime() - savedExec.periodStart.getTime();
    expect(diffMs).toBeCloseTo(30 * 24 * 60 * 60 * 1000, -3);
  });

  it('should use explicit periodStart and periodEnd from the command when provided', async () => {
    // Arrange
    const definition = buildDefinition();
    const execRepo = buildMockExecRepo();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      execRepo,
      buildMockEngine() as any,
      buildMockEventBus() as any,
    );
    const start = new Date('2025-07-01T00:00:00Z');
    const end = new Date('2025-07-08T00:00:00Z');

    // Act
    await handler.execute(buildCommand({
      reportDefinitionId: definition.getId(),
      periodStart: start,
      periodEnd: end,
    }));

    // Assert
    const savedExec = execRepo.save.mock.calls[0][0] as any;
    expect(savedExec.periodStart).toEqual(start);
    expect(savedExec.periodEnd).toEqual(end);
  });

  it('should publish a ReportFailedEvent via eventBus when engine throws', async () => {
    // Arrange
    const definition = buildDefinition();
    const eventBus = buildMockEventBus();
    const handler = new GenerateReportHandler(
      buildMockDefRepo(definition),
      buildMockExecRepo(),
      buildMockEngine(undefined, true) as any,
      eventBus as any,
    );

    // Act
    await handler.execute(buildCommand({ reportDefinitionId: definition.getId() }));

    // Assert
    expect(eventBus.publish).toHaveBeenCalledTimes(1);
  });
});
