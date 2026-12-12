import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { AcknowledgeAlertHandler } from '../application/handlers/AcknowledgeAlert.handler';
import { AcknowledgeAlertCommand } from '../application/commands/AcknowledgeAlert.command';

const now = new Date();

// Full stub satisfying every getter AlertInstanceResponseDto.fromDomain() calls.
const mockInstance = {
  getOrganizationId: () => 'org-001',
  acknowledge: jest.fn(),
  domainEvents: [],
  clearEvents: jest.fn(),
  getId: () => 'inst-001',
  getAlertRuleId: () => 'rule-001',
  getWorkspaceId: () => undefined,
  getStatus: () => 'acknowledged',
  getSeverity: () => 'critical',
  getPriority: () => ({ toString: () => 'P1' }),
  getTitle: () => 'High CPU',
  getDescription: () => 'Over threshold',
  getCaption: () => undefined,
  getCurrentValue: () => 90,
  getThreshold: () => 80,
  getValueHistory: () => [],
  getLabels: () => ({}),
  getAnnotations: () => ({}),
  getImpactedResources: () => [],
  getTags: () => [],
  getPolicy: () => undefined,
  getQuery: () => undefined,
  getQueryLanguage: () => undefined,
  getSnapshotUrl: () => undefined,
  getSnapshotStatus: () => undefined,
  getSnapshotGeneratedAt: () => undefined,
  getStartsAt: () => now,
  getEndsAt: () => undefined,
  getDuration: () => 0,
  getAcknowledgedAt: () => now,
  getAcknowledgedBy: () => 'user-001',
  getAcknowledgeComment: () => 'Investigating',
  getResolvedAt: () => undefined,
  getResolvedBy: () => undefined,
  getResolution: () => undefined,
  getFingerprint: () => 'fp-001',
  getSilencedUntil: () => undefined,
  getCreatedAt: () => now,
  getUpdatedAt: () => now,
};

const mockAlertInstanceRepository = {
  findById: jest.fn(),
  save: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

describe('AcknowledgeAlertHandler', () => {
  let handler: AcknowledgeAlertHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new AcknowledgeAlertHandler(
      mockAlertInstanceRepository as any,
      mockEventBus as any,
    );
  });

  it('should acknowledge an alert instance', async () => {
    // Arrange
    mockAlertInstanceRepository.findById.mockResolvedValue(mockInstance);
    mockAlertInstanceRepository.save.mockResolvedValue(undefined);

    const command = new AcknowledgeAlertCommand(
      'inst-001',
      'org-001',
      'user-001',
      'Investigating',
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockInstance.acknowledge).toHaveBeenCalledWith('user-001', 'Investigating');
    expect(mockAlertInstanceRepository.save).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when alert instance does not exist', async () => {
    // Arrange
    mockAlertInstanceRepository.findById.mockResolvedValue(null);

    const command = new AcknowledgeAlertCommand(
      'missing',
      'org-001',
      'user-001',
      undefined,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockAlertInstanceRepository.save).not.toHaveBeenCalled();
  });

  it('should throw ForbiddenException when org IDs do not match', async () => {
    // Arrange
    mockAlertInstanceRepository.findById.mockResolvedValue(mockInstance); // org-001

    const command = new AcknowledgeAlertCommand(
      'inst-001',
      'org-OTHER',
      'user-001',
      undefined,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(mockInstance.acknowledge).not.toHaveBeenCalled();
  });
});
