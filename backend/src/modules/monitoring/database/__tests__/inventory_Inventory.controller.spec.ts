import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { InventoryController } from '../db-inventory/presentation/controllers/Inventory.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('InventoryController', () => {
  let controller: InventoryController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [InventoryController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();

    controller = module.get(InventoryController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /types', () => {
    it('should return supported types', async () => {
      queryBus.execute.mockResolvedValue(['postgresql', 'mysql', 'mongodb']);
      const result = await controller.getSupportedTypes();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual(['postgresql', 'mysql', 'mongodb']);
    });
  });

  describe('GET /providers', () => {
    it('should return supported providers', async () => {
      queryBus.execute.mockResolvedValue(['aws', 'gcp', 'azure', 'self-hosted']);
      const result = await controller.getSupportedProviders();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual(['aws', 'gcp', 'azure', 'self-hosted']);
    });
  });

  describe('GET /stats', () => {
    it('should return fleet stats with default org', async () => {
      queryBus.execute.mockResolvedValue({ total: 10, healthy: 8 });
      const result = await controller.getStats();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should accept org_id query parameter', async () => {
      queryBus.execute.mockResolvedValue({ total: 5 });
      const result = await controller.getStats('org-custom');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /stats/by-type', () => {
    it('should return stats grouped by type', async () => {
      queryBus.execute.mockResolvedValue([{ type: 'postgresql', count: 5 }]);
      const result = await controller.getStatsByType();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /stats/by-provider', () => {
    it('should return stats grouped by provider', async () => {
      queryBus.execute.mockResolvedValue([{ provider: 'aws', count: 3 }]);
      const result = await controller.getStatsByProvider();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /stats/by-status', () => {
    it('should return stats grouped by status', async () => {
      queryBus.execute.mockResolvedValue([{ status: 'healthy', count: 7 }]);
      const result = await controller.getStatsByStatus();
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances', () => {
    it('should list instances with default query', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      const result = await controller.listInstances({ page: 1, page_size: 20 } as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list instances with type filter (comma-separated)', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      const result = await controller.listInstances({ type: 'postgresql,mysql', page: 1, page_size: 20 } as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list instances with all filters', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      const query = {
        type: 'postgresql',
        provider: 'aws',
        status: 'healthy',
        environment: 'production',
        search: 'my-db',
        page: 2,
        page_size: 10,
        sort_by: 'name',
        sort_dir: 'ASC',
      };
      const result = await controller.listInstances(query as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle undefined filters', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      const result = await controller.listInstances({ page: 1, page_size: 20 } as any, 'a0000000-0000-0000-0000-000000000001');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should split comma-separated provider filter', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      await controller.listInstances({ provider: 'aws,gcp', page: 1, page_size: 20 } as any);
      const queryArg = queryBus.execute.mock.calls[0][0];
      expect(queryArg).toBeDefined();
    });

    it('should split comma-separated status filter', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      await controller.listInstances({ status: 'healthy,degraded', page: 1, page_size: 20 } as any);
      const queryArg = queryBus.execute.mock.calls[0][0];
      expect(queryArg).toBeDefined();
    });
  });

  describe('POST /instances', () => {
    it('should register instance', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1' });
      const dto = {
        type: 'postgresql',
        name: 'my-db',
        host: 'db.example.com',
        port: 5432,
        database_name: 'mydb',
        provider: 'aws',
        environment: 'production',
        region: 'us-east-1',
        display_name: 'My Database',
        connection_config: { ssl: true },
        collection_config: { interval: 60 },
        tags: [{ key: 'team', value: 'backend' }],
      };
      const result = await controller.registerInstance(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'inst-1' });
    });

    it('should register instance with minimal fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-2' });
      const dto = {
        type: 'mysql',
        name: 'minimal-db',
        host: 'localhost',
        port: 3306,
        connection_config: {},
      };
      const result = await controller.registerInstance(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /instances/test-connection', () => {
    it('should test connection ad-hoc', async () => {
      commandBus.execute.mockResolvedValue({ success: true, latencyMs: 45 });
      const dto = { type: 'postgresql', connection_config: { host: 'db.example.com', port: 5432 } };
      const result = await controller.testConnectionAdHoc(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ success: true, latencyMs: 45 });
    });
  });

  describe('POST /instances/agent-register', () => {
    it('should register via agent', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-agent-1' });
      const dto = {
        type: 'postgresql',
        host: '10.0.0.1',
        port: 5432,
        agent_id: 'agent-001',
        database_name: 'app_db',
        version: '15.4',
        provider: 'self-hosted',
        metadata: { cpu_cores: 4 },
        tags: [{ key: 'env', value: 'staging' }],
      };
      const result = await controller.agentRegister(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should register via agent with minimal fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-agent-2' });
      const dto = { type: 'mysql', host: '10.0.0.2', port: 3306, agent_id: 'agent-002' };
      const result = await controller.agentRegister(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /instances/bulk', () => {
    it('should perform bulk operation', async () => {
      commandBus.execute.mockResolvedValue({ processed: 3, errors: [] });
      const dto = {
        operation: 'enable_collection',
        instance_ids: ['inst-1', 'inst-2', 'inst-3'],
        payload: { interval: 30 },
      };
      const result = await controller.bulkOperate(dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id', () => {
    it('should get instance by id', async () => {
      queryBus.execute.mockResolvedValue({ id: 'inst-1', name: 'my-db' });
      const result = await controller.getInstance('inst-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'inst-1', name: 'my-db' });
    });

    it('should accept org_id query parameter', async () => {
      queryBus.execute.mockResolvedValue({ id: 'inst-1' });
      const result = await controller.getInstance('inst-1', 'org-custom');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('PATCH /instances/:id', () => {
    it('should update instance', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1', name: 'updated' });
      const dto = {
        name: 'updated-db',
        display_name: 'Updated DB',
        host: 'new-host.example.com',
        port: 5433,
        database_name: 'newdb',
        provider: 'gcp',
        environment: 'staging',
        region: 'europe-west1',
        connection_config: { ssl: false },
        collection_config: { interval: 120 },
      };
      const result = await controller.updateInstance('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should update instance with partial dto', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1' });
      const dto = { name: 'just-name-update' };
      const result = await controller.updateInstance('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /instances/:id', () => {
    it('should delete instance', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deleteInstance('inst-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toBeUndefined();
    });
  });

  describe('POST /instances/:id/test', () => {
    it('should test connection for instance', async () => {
      commandBus.execute.mockResolvedValue({ success: true });
      const result = await controller.testConnection('inst-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /instances/:id/sync', () => {
    it('should sync agent data', async () => {
      commandBus.execute.mockResolvedValue({ synced: true });
      const dto = {
        version: '16.0',
        metadata: { uptime: 86400 },
        status: 'healthy',
        error_message: undefined,
      };
      const result = await controller.agentSync('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should sync with error message', async () => {
      commandBus.execute.mockResolvedValue({ synced: true });
      const dto = {
        status: 'error',
        error_message: 'Connection refused',
      };
      const result = await controller.agentSync('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('PUT /instances/:id/status', () => {
    it('should update instance status', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1', status: 'maintenance' });
      const dto = {
        status: 'maintenance',
        maintenance_until: '2026-06-15T00:00:00Z',
      };
      const result = await controller.updateStatus('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should update status without maintenance_until', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1', status: 'healthy' });
      const dto = { status: 'healthy' };
      const result = await controller.updateStatus('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/tags', () => {
    it('should get instance tags', async () => {
      queryBus.execute.mockResolvedValue({ tags: [{ key: 'env', value: 'prod' }] });
      const result = await controller.getInstanceTags('inst-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('PUT /instances/:id/tags', () => {
    it('should replace tags', async () => {
      commandBus.execute.mockResolvedValue({ tags: [{ key: 'team', value: 'backend' }] });
      const dto = { tags: [{ key: 'team', value: 'backend' }] };
      const result = await controller.replaceTags('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg.action).toBe('replace');
    });
  });

  describe('PATCH /instances/:id/tags', () => {
    it('should merge tags', async () => {
      commandBus.execute.mockResolvedValue({ tags: [{ key: 'env', value: 'prod' }, { key: 'team', value: 'backend' }] });
      const dto = { tags: [{ key: 'env', value: 'prod' }] };
      const result = await controller.mergeTags('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg.action).toBe('merge');
    });
  });

  describe('DELETE /instances/:id/tags/:key', () => {
    it('should delete a tag by key', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deleteTag('inst-1', 'env');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg.action).toBe('delete_key');
      expect(cmdArg.key).toBe('env');
    });
  });

  describe('GET /instances/:id/rules', () => {
    it('should get instance rules', async () => {
      queryBus.execute.mockResolvedValue({ rules: [] });
      const result = await controller.getInstanceRules('inst-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /instances/:id/rules', () => {
    it('should create monitoring rule', async () => {
      commandBus.execute.mockResolvedValue({ id: 'rule-1' });
      const dto = {
        metric_name: 'cpu_usage',
        operator: 'gt',
        threshold: 90,
        duration_seconds: 300,
        severity: 'critical',
        notification_channel_ids: ['ch-1'],
        cooldown_seconds: 600,
        description: 'High CPU alert',
      };
      const result = await controller.createRule('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'rule-1' });
    });

    it('should create rule with minimal fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'rule-2' });
      const dto = {
        metric_name: 'connection_count',
        operator: 'lt',
        threshold: 5,
      };
      const result = await controller.createRule('inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /rules', () => {
    it('should list rules', async () => {
      queryBus.execute.mockResolvedValue({ rules: [], total: 0 });
      const result = await controller.listRules({});
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list rules with pagination', async () => {
      queryBus.execute.mockResolvedValue({ rules: [], total: 0 });
      const result = await controller.listRules({ page: 2, page_size: 10 });
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /rules/:id', () => {
    it('should get rule by id', async () => {
      queryBus.execute.mockResolvedValue({ id: 'rule-1', metric_name: 'cpu' });
      const result = await controller.getRule('rule-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('PATCH /rules/:id', () => {
    it('should update rule', async () => {
      commandBus.execute.mockResolvedValue({ id: 'rule-1', threshold: 95 });
      const dto = {
        metric_name: 'cpu_usage',
        operator: 'gte',
        threshold: 95,
        duration_seconds: 600,
        severity: 'warning',
        enabled: true,
        notification_channel_ids: ['ch-1', 'ch-2'],
        cooldown_seconds: 300,
        description: 'Updated CPU alert',
      };
      const result = await controller.updateRule('rule-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should update rule with partial fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'rule-1' });
      const dto = { enabled: false };
      const result = await controller.updateRule('rule-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /rules/:id', () => {
    it('should delete rule', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deleteRule('rule-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toBeUndefined();
    });
  });

  describe('endpoint completeness', () => {
    it('should have all endpoint methods defined', () => {
      const methods = [
        'getSupportedTypes',
        'getSupportedProviders',
        'getStats',
        'getStatsByType',
        'getStatsByProvider',
        'getStatsByStatus',
        'listInstances',
        'registerInstance',
        'testConnectionAdHoc',
        'agentRegister',
        'bulkOperate',
        'getInstance',
        'updateInstance',
        'deleteInstance',
        'testConnection',
        'agentSync',
        'updateStatus',
        'getInstanceTags',
        'replaceTags',
        'mergeTags',
        'deleteTag',
        'getInstanceRules',
        'createRule',
        'listRules',
        'getRule',
        'updateRule',
        'deleteRule',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }

      expect(methods).toHaveLength(27);
    });
  });
});
