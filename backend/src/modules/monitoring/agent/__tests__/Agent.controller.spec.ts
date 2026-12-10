import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AgentController } from '../presentation/controllers/Agent.controller';

describe('AgentController', () => {
  let controller: AgentController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';

  beforeEach(async () => {
    const mockCommandBus = { execute: jest.fn() };
    const mockQueryBus = { execute: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AgentController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: QueryBus, useValue: mockQueryBus },
      ],
    }).compile();

    controller = module.get<AgentController>(AgentController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should register an agent and return id', async () => {
      // Arrange
      const mockId = '550e8400-e29b-41d4-a716-446655440001';
      commandBus.execute.mockResolvedValue(mockId);

      const dto = {
        name: 'new-agent',
        type: 'tfo-agent',
        host: '10.0.1.100',
        organizationId: mockOrganizationId,
        port: 4317,
      };

      // register now binds org from the authenticated API key, not the body.
      const req = { apiKey: { organizationId: mockOrganizationId, workspaceId: undefined } };

      // Act
      const result = await controller.register(dto as any, req as any);

      // Assert
      expect(commandBus.execute).toHaveBeenCalled();
      expect(result).toEqual({ id: mockId });
    });
  });

  describe('list', () => {
    it('should list agents with pagination', async () => {
      // Arrange
      const mockResult = {
        agents: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      };
      queryBus.execute.mockResolvedValue(mockResult);

      const query = { page: 1, limit: 20, organizationId: mockOrganizationId };

      // Act
      const result = await controller.list(query as any);

      // Assert
      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockResult);
    });
  });

  describe('get', () => {
    it('should return a single agent by id', async () => {
      // Arrange
      const mockAgent = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'test-agent',
        type: 'tfo-agent',
        host: '10.0.1.100',
        status: 'healthy',
      };
      queryBus.execute.mockResolvedValue(mockAgent);

      // Act — get is org-scoped from the JWT (req.user.organizationId)
      const req = { user: { organizationId: mockOrganizationId } };
      const result = await controller.get('550e8400-e29b-41d4-a716-446655440001', req as any);

      // Assert
      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockAgent);
    });
  });

  describe('deregister', () => {
    it('should deregister an agent', async () => {
      // Arrange
      commandBus.execute.mockResolvedValue(undefined);

      // Act — deregister is org-scoped from the JWT (req.user.organizationId)
      const req = { user: { organizationId: mockOrganizationId } };
      await controller.deregister('550e8400-e29b-41d4-a716-446655440001', req as any);

      // Assert
      expect(commandBus.execute).toHaveBeenCalled();
    });
  });

  describe('heartbeat', () => {
    it('should record agent heartbeat', async () => {
      // Arrange
      commandBus.execute.mockResolvedValue(undefined);
      const req = { apiKey: { organizationId: mockOrganizationId, workspaceId: undefined } };
      const dto = { status: 'healthy' };

      // Act
      const result = await controller.heartbeat('agent-001', dto as any, req);

      // Assert
      expect(commandBus.execute).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });
});
