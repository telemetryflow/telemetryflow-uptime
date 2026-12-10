import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { DeregisterAgentHandler } from '../application/handlers/DeregisterAgent.handler';
import { DeregisterAgentCommand } from '../application/commands/DeregisterAgent.command';
import { AGENT_REPOSITORY } from '../domain/repositories';
import { Agent } from '../domain/aggregates/Agent';
import { AgentTypeEnum } from '../domain/value-objects/AgentType';

describe('DeregisterAgentHandler', () => {
  let handler: DeregisterAgentHandler;
  let agentRepository: jest.Mocked<any>;
  let eventBus: jest.Mocked<EventBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockAgentId = '550e8400-e29b-41d4-a716-446655440100';

  const createMockAgent = () => {
    const now = new Date();
    return Agent.reconstitute({
      id: mockAgentId,
      name: 'agent-to-deregister',
      type: AgentTypeEnum.TFO_AGENT,
      host: '10.0.1.100',
      status: 'healthy',
      labels: {},
      config: {},
      organizationId: mockOrganizationId,
      createdAt: now,
      updatedAt: now,
    });
  };

  beforeEach(async () => {
    agentRepository = {
      findById: jest.fn(),
      softDelete: jest.fn().mockResolvedValue(undefined),
    };

    const mockEventBus = {
      publish: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeregisterAgentHandler,
        { provide: AGENT_REPOSITORY, useValue: agentRepository },
        { provide: EventBus, useValue: mockEventBus },
      ],
    }).compile();

    handler = module.get<DeregisterAgentHandler>(DeregisterAgentHandler);
    eventBus = module.get(EventBus);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should deregister an existing agent', async () => {
    // Arrange
    const mockAgent = createMockAgent();
    agentRepository.findById.mockResolvedValue(mockAgent);

    const command = new DeregisterAgentCommand(mockAgentId);

    // Act
    await handler.execute(command);

    // Assert
    expect(agentRepository.softDelete).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw NotFoundException when agent not found', async () => {
    // Arrange
    agentRepository.findById.mockResolvedValue(null);

    const command = new DeregisterAgentCommand('non-existent-id');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(agentRepository.softDelete).not.toHaveBeenCalled();
  });

  it('should publish AgentDeregisteredEvent', async () => {
    // Arrange
    const mockAgent = createMockAgent();
    agentRepository.findById.mockResolvedValue(mockAgent);

    const command = new DeregisterAgentCommand(mockAgentId, 'maintenance');

    // Act
    await handler.execute(command);

    // Assert
    expect(eventBus.publish).toHaveBeenCalled();
  });
});
