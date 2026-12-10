import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { ConflictException } from '@nestjs/common';
import { RegisterAgentHandler } from '../application/handlers/RegisterAgent.handler';
import { RegisterAgentCommand } from '../application/commands/RegisterAgent.command';
import { AGENT_REPOSITORY } from '../domain/repositories';

describe('RegisterAgentHandler', () => {
  let handler: RegisterAgentHandler;
  let agentRepository: jest.Mocked<any>;
  let eventBus: jest.Mocked<EventBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';

  beforeEach(async () => {
    agentRepository = {
      save: jest.fn().mockResolvedValue(undefined),
      findByName: jest.fn().mockResolvedValue(null),
      findByHost: jest.fn().mockResolvedValue(null),
    };

    const mockEventBus = {
      publish: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterAgentHandler,
        { provide: AGENT_REPOSITORY, useValue: agentRepository },
        { provide: EventBus, useValue: mockEventBus },
      ],
    }).compile();

    handler = module.get<RegisterAgentHandler>(RegisterAgentHandler);
    eventBus = module.get(EventBus);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should register a new agent and return its ID', async () => {
    // Arrange
    const command = new RegisterAgentCommand(
      'tfo-agent-prod-001',
      'tfo-agent',
      '10.0.1.100',
      mockOrganizationId,
      4317,
      '2.1.0',
      { env: 'production' },
      {},
      mockWorkspaceId,
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(agentRepository.save).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('should publish domain events after registration', async () => {
    // Arrange
    const command = new RegisterAgentCommand(
      'tfo-agent-event-test',
      'tfo-agent',
      '10.0.2.10',
      mockOrganizationId,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw ConflictException when agent name already exists', async () => {
    // Arrange
    const existingAgent = { id: 'existing-id' };
    agentRepository.findByName.mockResolvedValue(existingAgent);

    const command = new RegisterAgentCommand(
      'existing-agent',
      'tfo-agent',
      '10.0.3.10',
      mockOrganizationId,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    expect(agentRepository.save).not.toHaveBeenCalled();
  });

  it('should throw ConflictException when agent host already exists in organization', async () => {
    // Arrange
    const existingAgent = { id: 'existing-host-id' };
    agentRepository.findByHost.mockResolvedValue(existingAgent);

    const command = new RegisterAgentCommand(
      'new-agent-same-host',
      'tfo-agent',
      '10.0.4.10',
      mockOrganizationId,
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    expect(agentRepository.save).not.toHaveBeenCalled();
  });

  it('should handle all valid agent types', async () => {
    // Arrange
    const types = ['tfo-agent', 'tfo-collector', 'otel-collector', 'prometheus', 'fluentbit'];

    for (const type of types) {
      agentRepository.findByName.mockResolvedValue(null);
      agentRepository.findByHost.mockResolvedValue(null);

      const command = new RegisterAgentCommand(
        `agent-${type}`,
        type,
        `10.0.5.${types.indexOf(type) + 1}`,
        mockOrganizationId,
      );

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(typeof result).toBe('string');
    }
  });

  it('should check uniqueness by name and host within organization', async () => {
    // Arrange
    const command = new RegisterAgentCommand(
      'unique-agent',
      'tfo-agent',
      '10.0.6.10',
      mockOrganizationId,
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(agentRepository.findByName).toHaveBeenCalledWith('unique-agent', mockOrganizationId);
    expect(agentRepository.findByHost).toHaveBeenCalledWith('10.0.6.10', mockOrganizationId);
  });
});
