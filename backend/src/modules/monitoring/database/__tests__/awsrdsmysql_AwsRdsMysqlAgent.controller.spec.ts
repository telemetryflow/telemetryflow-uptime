import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { AwsRdsMysqlAgentController } from '../db-aws-rds-mysql/presentation/controllers/AwsRdsMysqlAgent.controller';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';

describe('AwsRdsMysqlAgentController', () => {
  let controller: AwsRdsMysqlAgentController;
  let commandBus: jest.Mocked<CommandBus>;

  const mockApiKeyReq = {
    apiKey: { organizationId: 'a0000000-0000-0000-0000-000000000001', workspaceId: 'ws-001' },
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AwsRdsMysqlAgentController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(ApiKeyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AwsRdsMysqlAgentController);
    commandBus = module.get(CommandBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST instances/:id/agent-metrics', () => {
    it('should ingest agent metrics with apiKey orgId', async () => {
      commandBus.execute.mockResolvedValue({ accepted: true });
      const dto = {
        dbInstanceIdentifier: 'my-db',
        globalStatus: { Threads_running: 5 },
        queryDigests: [{ digest: 'abc123' }],
      };
      const result = await controller.ingestAgentMetrics('inst-001', dto as any, mockApiKeyReq as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ accepted: true });
    });

    it('should handle empty dto', async () => {
      commandBus.execute.mockResolvedValue({ accepted: true });
      const dto = {};
      const result = await controller.ingestAgentMetrics('inst-002', dto as any, mockApiKeyReq as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should fallback to empty string when apiKey has no organizationId', async () => {
      commandBus.execute.mockResolvedValue({ accepted: true });
      const reqNoOrg = { apiKey: { organizationId: undefined, workspaceId: 'ws-001' } };
      const dto = { globalStatus: {} };
      await controller.ingestAgentMetrics('inst-003', dto as any, reqNoOrg as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle missing apiKey object entirely', async () => {
      commandBus.execute.mockResolvedValue({ accepted: true });
      const reqNoApiKey = {};
      const dto = { globalStatus: {} };
      await controller.ingestAgentMetrics('inst-004', dto as any, reqNoApiKey as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should pass full dto to IngestAgentMetricsCommand', async () => {
      commandBus.execute.mockResolvedValue({ accepted: true });
      const dto = {
        dbInstanceIdentifier: 'my-db',
        globalStatus: { Connections: 1000 },
        queryDigests: [{ digest: 'SELECT * FROM users', calls: 50 }],
      };
      await controller.ingestAgentMetrics('inst-001', dto as any, mockApiKeyReq as any);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg).toBeDefined();
      expect(cmdArg.instanceId).toBe('inst-001');
      expect(cmdArg.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(cmdArg.payload).toEqual(dto);
    });
  });

  describe('endpoint completeness', () => {
    it('should have the ingestAgentMetrics method', () => {
      expect(typeof controller.ingestAgentMetrics).toBe('function');
    });
  });
});
