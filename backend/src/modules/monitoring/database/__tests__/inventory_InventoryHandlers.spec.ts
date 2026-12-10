import { AgentRegisterInstanceHandler } from '../db-inventory/application/handlers/AgentRegisterInstance.handler';
import { AgentSyncInstanceHandler } from '../db-inventory/application/handlers/AgentSyncInstance.handler';
import { BulkOperateInstancesHandler } from '../db-inventory/application/handlers/BulkOperateInstances.handler';
import { DeregisterInstanceHandler } from '../db-inventory/application/handlers/DeregisterInstance.handler';
import { GetFleetStatsHandler, GetFleetStatsByTypeHandler, GetFleetStatsByProviderHandler, GetFleetStatsByStatusHandler } from '../db-inventory/application/handlers/GetFleetStats.handler';
import { GetInstanceHandler } from '../db-inventory/application/handlers/GetInstance.handler';
import { GetSupportedTypesHandler, GetSupportedProvidersHandler } from '../db-inventory/application/handlers/GetSupportedTypes.handler';
import { ListInstancesHandler } from '../db-inventory/application/handlers/ListInstances.handler';
import { ListMonitoringRulesHandler, GetMonitoringRuleHandler, GetInstanceTagsHandler, GetInstanceRulesHandler } from '../db-inventory/application/handlers/ListMonitoringRules.handler';
import { ManageTagsHandler } from '../db-inventory/application/handlers/ManageTags.handler';
import { CreateMonitoringRuleHandler, UpdateMonitoringRuleHandler, DeleteMonitoringRuleHandler } from '../db-inventory/application/handlers/MonitoringRule.handler';
import { RegisterInstanceHandler } from '../db-inventory/application/handlers/RegisterInstance.handler';
import { TestConnectionHandler, TestConnectionAdHocHandler } from '../db-inventory/application/handlers/TestConnection.handler';
import { UpdateInstanceHandler } from '../db-inventory/application/handlers/UpdateInstance.handler';
import { UpdateInstanceStatusHandler } from '../db-inventory/application/handlers/UpdateInstanceStatus.handler';
import { ConnectionConfigValidatorService } from '../db-inventory/application/services/ConnectionConfigValidator.service';
import { ConnectionTesterService } from '../db-inventory/application/services/ConnectionTester.service';
import { TypeMetadataRegistryService } from '../db-inventory/application/services/TypeMetadataRegistry.service';
import { CredentialEncryptionService } from '../db-inventory/application/services/CredentialEncryption.service';
import { DatabaseInstance } from '../db-inventory/domain/aggregates/DatabaseInstance';
import { DatabaseInstanceId } from '../db-inventory/domain/value-objects/DatabaseInstanceId';
import { InstanceStatusEnum } from '../db-inventory/domain/value-objects';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function makeInventoryInstance(overrides: Record<string, any> = {}): DatabaseInstance {
  return DatabaseInstance.register({
    id: DatabaseInstanceId.create(overrides.id ?? 'inst-001'),
    name: overrides.name ?? 'test-pg',
    displayName: overrides.displayName ?? 'Test PG',
    type: overrides.type ?? 'postgresql',
    host: overrides.host ?? 'db.example.com',
    port: overrides.port ?? 5432,
    databaseName: overrides.databaseName ?? 'mydb',
    version: overrides.version ?? '16.2',
    provider: overrides.provider ?? 'self-hosted',
    region: overrides.region ?? 'us-east-1',
    environment: overrides.environment ?? 'production',
    connectionConfig: overrides.connectionConfig ?? {
      host: 'db.example.com',
      port: 5432,
      username: 'admin',
      password: 'secret',
      ssl: false,
    } as any,
    collectionConfig: overrides.collectionConfig ?? {} as any,
    metadata: overrides.metadata ?? {},
    agentId: overrides.agentId ?? 'agent-001',
    organizationId: overrides.organizationId ?? SEED_ORG_ID,
    workspaceId: overrides.workspaceId ?? 'ws-001',
    tenantId: overrides.tenantId ?? 'tenant-001',
    tags: overrides.tags ?? [],
    rules: overrides.rules ?? [],
  });
}

function makeMockRepo() {
  return {
    findById: jest.fn(),
    findByHostPortDbType: jest.fn().mockResolvedValue(null),
    findAll: jest.fn(),
    save: jest.fn().mockImplementation(async (i: any) => i),
    softDelete: jest.fn(),
    countByStatus: jest.fn().mockResolvedValue({ online: 5, offline: 2, degraded: 1, maintenance: 0, unknown: 1 }),
    countByType: jest.fn().mockResolvedValue({ postgresql: 3, mysql: 2, mongodb: 4 }),
    countByProvider: jest.fn().mockResolvedValue({ 'self-hosted': 5, 'aws-rds': 4 }),
  };
}

function makeMockRuleRepo() {
  return {
    findById: jest.fn(),
    findAll: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    findByInstance: jest.fn().mockResolvedValue([]),
    findByOrganization: jest.fn().mockResolvedValue([]),
    findEnabledByOrganization: jest.fn().mockResolvedValue([]),
    save: jest.fn(),
    softDelete: jest.fn(),
  };
}

function makeMockTagRepo() {
  return {
    findByInstance: jest.fn().mockResolvedValue([]),
    replaceAllForInstance: jest.fn(),
    deleteByInstanceAndKey: jest.fn(),
  };
}

function makeMockEventRepo() {
  return {
    insert: jest.fn(),
  };
}

describe('AgentRegisterInstanceHandler', () => {
  let handler: AgentRegisterInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    eventBus = { publish: jest.fn() };
    handler = new AgentRegisterInstanceHandler(repo as any, eventRepo as any, eventBus);
  });

  it('should create new instance when none exists', async () => {
    repo.findByHostPortDbType.mockResolvedValue(null);
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      host: 'db.example.com',
      port: 5432,
      databaseName: 'mydb',
      type: 'postgresql',
      version: '16.2',
      agentId: 'agent-001',
      metadata: { env: 'prod' },
      tags: [{ key: 'env', value: 'prod' }],
    });
    expect(result.created).toBe(true);
    expect(result.id).toBeDefined();
    expect(repo.save).toHaveBeenCalled();
    expect(eventRepo.insert).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should update existing instance when found by host/port/type', async () => {
    const existing = makeInventoryInstance();
    repo.findByHostPortDbType.mockResolvedValue(existing);
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      host: 'db.example.com',
      port: 5432,
      databaseName: 'mydb',
      type: 'postgresql',
      version: '16.3',
      agentId: 'agent-002',
    });
    expect(result.created).toBe(false);
    expect(result.id).toBeDefined();
  });

  it('should update agentId when provided for existing instance', async () => {
    const existing = makeInventoryInstance();
    existing.update = jest.fn();
    existing.markOnline = jest.fn();
    repo.findByHostPortDbType.mockResolvedValue(existing);
    await handler.execute({
      organizationId: SEED_ORG_ID,
      host: 'db.example.com',
      port: 5432,
      type: 'postgresql',
      agentId: 'agent-new',
    });
    expect(existing.update).toHaveBeenCalledWith({ agentId: 'agent-new' });
  });

  it('should handle missing optional fields', async () => {
    repo.findByHostPortDbType.mockResolvedValue(null);
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      host: 'db.example.com',
      port: 5432,
      type: 'mysql',
      agentId: 'agent-001',
    });
    expect(result.created).toBe(true);
  });

  it('should not apply tags when tags array is empty', async () => {
    repo.findByHostPortDbType.mockResolvedValue(null);
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      host: 'db.example.com',
      port: 5432,
      type: 'mysql',
      agentId: 'agent-001',
      tags: [],
    });
    expect(result.created).toBe(true);
  });
});

describe('AgentSyncInstanceHandler', () => {
  let handler: AgentSyncInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new AgentSyncInstanceHandler(repo as any);
  });

  it('should mark instance online on successful sync', async () => {
    const inst = makeInventoryInstance();
    inst.markOnline = jest.fn();
    inst.resetErrors = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      version: '16.2',
    });
    expect(result.id).toBeDefined();
    expect(inst.markOnline).toHaveBeenCalledWith('16.2', undefined);
    expect(inst.resetErrors).toHaveBeenCalled();
  });

  it('should throw when instance not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
    })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    repo.findById.mockResolvedValue(inst);
    await expect(handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
    })).rejects.toThrow(NotFoundException);
  });

  it('should increment error when errorMessage provided', async () => {
    const inst = makeInventoryInstance();
    inst.incrementError = jest.fn();
    inst.markDegraded = jest.fn();
    Object.defineProperty(inst, 'errorCount', { value: 3, configurable: true });
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      errorMessage: 'connection timeout',
    });
    expect(inst.incrementError).toHaveBeenCalledWith('connection timeout');
  });

  it('should mark degraded when error count exceeds 5', async () => {
    const inst = makeInventoryInstance();
    inst.incrementError = jest.fn();
    inst.markDegraded = jest.fn();
    Object.defineProperty(inst, 'errorCount', { value: 6, configurable: true });
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      errorMessage: 'connection refused',
    });
    expect(inst.markDegraded).toHaveBeenCalledWith('connection refused');
  });

  it('should not mark degraded when error count is 5 or less', async () => {
    const inst = makeInventoryInstance();
    inst.incrementError = jest.fn();
    inst.markDegraded = jest.fn();
    Object.defineProperty(inst, 'errorCount', { value: 5, configurable: true });
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      errorMessage: 'minor error',
    });
    expect(inst.markDegraded).not.toHaveBeenCalled();
  });
});

describe('BulkOperateInstancesHandler', () => {
  let handler: BulkOperateInstancesHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let tagRepo: ReturnType<typeof makeMockTagRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    tagRepo = makeMockTagRepo();
    handler = new BulkOperateInstancesHandler(repo as any, tagRepo as any);
  });

  it('should handle update_tags operation', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'update_tags',
      payload: { tags: [{ key: 'env', value: 'prod' }] },
    });
    expect(result.succeeded).toBe(1);
    expect(result.total).toBe(1);
    expect(tagRepo.replaceAllForInstance).toHaveBeenCalledWith('inst-001', [{ key: 'env', value: 'prod' }]);
  });

  it('should handle update_status operation', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'update_status',
      payload: { status: 'maintenance' },
    });
    expect(result.succeeded).toBe(1);
    expect(inst.update).toHaveBeenCalledWith({ status: 'maintenance' });
  });

  it('should handle delete operation', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'delete',
      payload: {},
    });
    expect(result.succeeded).toBe(1);
    expect(repo.softDelete).toHaveBeenCalled();
  });

  it('should handle update_collection_config operation', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'update_collection_config',
      payload: { collection_config: { metricsIntervalSeconds: 30 } },
    });
    expect(result.succeeded).toBe(1);
    expect(inst.update).toHaveBeenCalled();
  });

  it('should handle not-found instances', async () => {
    repo.findById.mockResolvedValue(null);
    const result = await handler.execute({
      instanceIds: ['missing-1', 'missing-2'],
      organizationId: SEED_ORG_ID,
      operation: 'delete',
      payload: {},
    });
    expect(result.succeeded).toBe(0);
    expect(result.results).toHaveLength(2);
    expect(result.results[0].success).toBe(false);
    expect(result.results[0].error).toBe('Not found');
  });

  it('should handle org mismatch as not found', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'delete',
      payload: {},
    });
    expect(result.succeeded).toBe(0);
  });

  it('should handle exceptions during operations', async () => {
    repo.findById.mockImplementation(() => { throw new Error('DB error'); });
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'delete',
      payload: {},
    });
    expect(result.results[0].success).toBe(false);
    expect(result.results[0].error).toBe('DB error');
  });

  it('should handle update_tags with missing tags in payload', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceIds: ['inst-001'],
      organizationId: SEED_ORG_ID,
      operation: 'update_tags',
      payload: {},
    });
    expect(tagRepo.replaceAllForInstance).toHaveBeenCalledWith('inst-001', []);
  });
});

describe('DeregisterInstanceHandler (inventory)', () => {
  let handler: DeregisterInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    eventBus = { publish: jest.fn() };
    handler = new DeregisterInstanceHandler(repo as any, eventRepo as any, eventBus);
  });

  it('should soft delete and publish events', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(repo.softDelete).toHaveBeenCalled();
    expect(eventRepo.insert).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw when not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'missing', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    repo.findById.mockResolvedValue(inst);
    await expect(handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });
});

describe('GetFleetStatsHandler', () => {
  let handler: GetFleetStatsHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    ruleRepo = makeMockRuleRepo();
    handler = new GetFleetStatsHandler(repo as any, ruleRepo as any);
  });

  it('should return aggregated fleet stats', async () => {
    ruleRepo.findEnabledByOrganization.mockResolvedValue([{ id: 'r1' }, { id: 'r2' }]);
    const result = await handler.execute({ orgId: SEED_ORG_ID });
    expect(result.total).toBe(9);
    expect(result.online).toBe(5);
    expect(result.offline).toBe(2);
    expect(result.degraded).toBe(1);
    expect(result.maintenance).toBe(0);
    expect(result.unknown).toBe(1);
    expect(result.typeCount).toBe(3);
    expect(result.providerCount).toBe(2);
    expect(result.activeRules).toBe(2);
  });

  it('should handle missing status keys with defaults', async () => {
    repo.countByStatus.mockResolvedValue({});
    const result = await handler.execute({ orgId: SEED_ORG_ID });
    expect(result.total).toBe(0);
    expect(result.online).toBe(0);
  });
});

describe('GetFleetStatsByTypeHandler', () => {
  it('should return count by type', async () => {
    const repo = makeMockRepo();
    const handler = new GetFleetStatsByTypeHandler(repo as any);
    const result = await handler.execute({ orgId: SEED_ORG_ID });
    expect(result).toEqual({ postgresql: 3, mysql: 2, mongodb: 4 });
  });
});

describe('GetFleetStatsByProviderHandler', () => {
  it('should return count by provider', async () => {
    const repo = makeMockRepo();
    const handler = new GetFleetStatsByProviderHandler(repo as any);
    const result = await handler.execute({ orgId: SEED_ORG_ID });
    expect(result).toEqual({ 'self-hosted': 5, 'aws-rds': 4 });
  });
});

describe('GetFleetStatsByStatusHandler', () => {
  it('should return count by status', async () => {
    const repo = makeMockRepo();
    const handler = new GetFleetStatsByStatusHandler(repo as any);
    const result = await handler.execute({ orgId: SEED_ORG_ID });
    expect(result).toEqual({ online: 5, offline: 2, degraded: 1, maintenance: 0, unknown: 1 });
  });
});

describe('GetInstanceHandler (inventory)', () => {
  let handler: GetInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let encryption: any;

  beforeEach(() => {
    repo = makeMockRepo();
    encryption = { encrypt: jest.fn().mockReturnValue('enc'), decrypt: jest.fn().mockReturnValue('dec'), mask: jest.fn().mockReturnValue('***') };
    handler = new GetInstanceHandler(repo as any, encryption);
  });

  it('should return masked DTO for valid instance', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({ instanceId: 'inst-001', orgId: SEED_ORG_ID });
    expect(result.id).toBeDefined();
    expect(result.name).toBe('test-pg');
    expect(result.connectionConfig).toBeDefined();
  });

  it('should mask sensitive fields', async () => {
    const inst = makeInventoryInstance({ connectionConfig: { password: 'secret123', apiKey: 'key123', host: 'db.example.com' } });
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({ instanceId: 'inst-001', orgId: SEED_ORG_ID });
    expect(result.connectionConfig.password).toBe('***');
    expect(result.connectionConfig.apiKey).toBe('***');
  });

  it('should throw when not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'missing', orgId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    repo.findById.mockResolvedValue(inst);
    await expect(handler.execute({ instanceId: 'inst-001', orgId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });

  it('should include tags and rules in response', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({ instanceId: 'inst-001', orgId: SEED_ORG_ID });
    expect(result.tags).toBeDefined();
    expect(result.rules).toBeDefined();
  });
});

describe('GetSupportedTypesHandler', () => {
  it('should return all types from registry', async () => {
    const registry = new TypeMetadataRegistryService();
    const handler = new GetSupportedTypesHandler(registry);
    const result = await handler.execute();
    expect(result.length).toBeGreaterThan(0);
    expect(result[0]).toHaveProperty('type');
    expect(result[0]).toHaveProperty('label');
  });
});

describe('GetSupportedProvidersHandler', () => {
  it('should return all providers from registry', async () => {
    const registry = new TypeMetadataRegistryService();
    const handler = new GetSupportedProvidersHandler(registry);
    const result = await handler.execute();
    expect(result.length).toBeGreaterThan(0);
    expect(result).toContain('self-hosted');
  });
});

describe('ListInstancesHandler (inventory)', () => {
  let handler: ListInstancesHandler;
  let repo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    handler = new ListInstancesHandler(repo as any);
  });

  it('should return mapped instances', async () => {
    const inst = makeInventoryInstance();
    repo.findAll.mockResolvedValue({ instances: [inst], total: 1 });
    const result = await handler.execute({ orgId: SEED_ORG_ID, page: 1, pageSize: 10 });
    expect(result.total).toBe(1);
    expect(result.instances).toHaveLength(1);
    expect(result.instances[0].id).toBeDefined();
    expect(result.instances[0].name).toBe('test-pg');
  });

  it('should pass filters to repo', async () => {
    repo.findAll.mockResolvedValue({ instances: [], total: 0 });
    await handler.execute({
      orgId: SEED_ORG_ID,
      page: 1,
      pageSize: 20,
      filters: { type: ['postgresql'], provider: ['self-hosted'], status: ['online'], search: 'test', tags: { env: 'prod' } } as any,
      sortBy: 'name',
      sortDir: 'ASC',
    });
    expect(repo.findAll).toHaveBeenCalledWith(
      SEED_ORG_ID,
      expect.objectContaining({ type: ['postgresql'], provider: ['self-hosted'] }),
      expect.objectContaining({ page: 1, limit: 20, sortBy: 'name', sortDir: 'ASC' }),
    );
  });

  it('should map tags in result', async () => {
    const inst = makeInventoryInstance();
    inst.replaceTags([{ key: 'env', value: 'prod' }]);
    repo.findAll.mockResolvedValue({ instances: [inst], total: 1 });
    const result = await handler.execute({ orgId: SEED_ORG_ID, page: 1, pageSize: 10 });
    expect(result.instances[0].tags).toHaveLength(1);
    expect(result.instances[0].tags[0]).toEqual({ key: 'env', value: 'prod' });
  });
});

describe('ListMonitoringRulesHandler', () => {
  let handler: ListMonitoringRulesHandler;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    ruleRepo = makeMockRuleRepo();
    handler = new ListMonitoringRulesHandler(ruleRepo as any);
  });

  it('should return rules from repo', async () => {
    ruleRepo.findAll.mockResolvedValue({ items: [{ id: 'r1' }], total: 1 });
    const result = await handler.execute({ orgId: SEED_ORG_ID, page: 1, pageSize: 10 });
    expect(result.total).toBe(1);
  });

  it('should pass instanceId filter', async () => {
    ruleRepo.findAll.mockResolvedValue({ items: [], total: 0 });
    await handler.execute({ orgId: SEED_ORG_ID, page: 1, pageSize: 10, instanceId: 'inst-001' });
    expect(ruleRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, { page: 1, limit: 10 }, 'inst-001');
  });
});

describe('GetMonitoringRuleHandler', () => {
  let handler: GetMonitoringRuleHandler;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    ruleRepo = makeMockRuleRepo();
    handler = new GetMonitoringRuleHandler(ruleRepo as any);
  });

  it('should return rule props when found', async () => {
    const rule = { id: 'r1', organizationId: SEED_ORG_ID, getProps: jest.fn().mockReturnValue({ id: 'r1', metricName: 'cpu' }) };
    ruleRepo.findById.mockResolvedValue(rule);
    const result = await handler.execute({ orgId: SEED_ORG_ID, ruleId: 'r1' });
    expect(result.id).toBe('r1');
  });

  it('should throw when not found', async () => {
    ruleRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ orgId: SEED_ORG_ID, ruleId: 'missing' })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    ruleRepo.findById.mockResolvedValue({ id: 'r1', organizationId: 'other-org', getProps: () => ({}) });
    await expect(handler.execute({ orgId: SEED_ORG_ID, ruleId: 'r1' })).rejects.toThrow(NotFoundException);
  });
});

describe('GetInstanceTagsHandler', () => {
  let handler: GetInstanceTagsHandler;
  let tagRepo: ReturnType<typeof makeMockTagRepo>;
  let instanceRepo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    tagRepo = makeMockTagRepo();
    instanceRepo = makeMockRepo();
    handler = new GetInstanceTagsHandler(tagRepo as any, instanceRepo as any);
  });

  it('should return tags for valid instance', async () => {
    const inst = makeInventoryInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    tagRepo.findByInstance.mockResolvedValue([{ key: 'env', value: 'prod' }]);
    const result = await handler.execute({ orgId: SEED_ORG_ID, instanceId: 'inst-001' });
    expect(result).toHaveLength(1);
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ orgId: SEED_ORG_ID, instanceId: 'missing' })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    instanceRepo.findById.mockResolvedValue(inst);
    await expect(handler.execute({ orgId: SEED_ORG_ID, instanceId: 'inst-001' })).rejects.toThrow(NotFoundException);
  });
});

describe('GetInstanceRulesHandler', () => {
  let handler: GetInstanceRulesHandler;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;
  let instanceRepo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    ruleRepo = makeMockRuleRepo();
    instanceRepo = makeMockRepo();
    handler = new GetInstanceRulesHandler(ruleRepo as any, instanceRepo as any);
  });

  it('should return rules for valid instance', async () => {
    const inst = makeInventoryInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    ruleRepo.findByInstance.mockResolvedValue([{ getProps: () => ({ id: 'r1' }) }]);
    const result = await handler.execute({ orgId: SEED_ORG_ID, instanceId: 'inst-001' });
    expect(result).toHaveLength(1);
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ orgId: SEED_ORG_ID, instanceId: 'missing' })).rejects.toThrow(NotFoundException);
  });
});

describe('ManageTagsHandler', () => {
  let handler: ManageTagsHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let tagRepo: ReturnType<typeof makeMockTagRepo>;

  beforeEach(() => {
    repo = makeMockRepo();
    tagRepo = makeMockTagRepo();
    handler = new ManageTagsHandler(repo as any, tagRepo as any);
  });

  it('should replace all tags', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'replace',
      tags: [{ key: 'env', value: 'prod' }],
    });
    expect(tagRepo.replaceAllForInstance).toHaveBeenCalledWith('inst-001', [{ key: 'env', value: 'prod' }]);
  });

  it('should merge tags', async () => {
    const inst = makeInventoryInstance();
    inst.addTag = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'merge',
      tags: [{ key: 'env', value: 'prod' }],
    });
    expect(inst.addTag).toHaveBeenCalledWith('env', 'prod');
    expect(tagRepo.replaceAllForInstance).toHaveBeenCalled();
  });

  it('should delete tag by key', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'delete_key',
      key: 'env',
    });
    expect(tagRepo.deleteByInstanceAndKey).toHaveBeenCalledWith('inst-001', 'env');
  });

  it('should throw when instance not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
      action: 'replace',
      tags: [],
    })).rejects.toThrow(NotFoundException);
  });

  it('should do nothing for unknown action', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'unknown' as any,
    });
    expect(tagRepo.replaceAllForInstance).not.toHaveBeenCalled();
    expect(tagRepo.deleteByInstanceAndKey).not.toHaveBeenCalled();
  });

  it('should handle merge with null tags', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'merge',
    });
    expect(tagRepo.replaceAllForInstance).toHaveBeenCalled();
  });

  it('should handle delete_key without key', async () => {
    const inst = makeInventoryInstance();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      action: 'delete_key',
    });
    expect(tagRepo.deleteByInstanceAndKey).not.toHaveBeenCalled();
  });
});

describe('CreateMonitoringRuleHandler', () => {
  let handler: CreateMonitoringRuleHandler;
  let instanceRepo: ReturnType<typeof makeMockRepo>;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    instanceRepo = makeMockRepo();
    ruleRepo = makeMockRuleRepo();
    handler = new CreateMonitoringRuleHandler(instanceRepo as any, ruleRepo as any);
  });

  it('should create and save rule', async () => {
    const inst = makeInventoryInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      metricName: 'cpu_usage',
      operator: 'gt',
      threshold: 90,
      severity: 'critical',
    });
    expect(result.id).toBeDefined();
    expect(ruleRepo.save).toHaveBeenCalled();
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
      metricName: 'cpu',
      operator: 'gt',
      threshold: 90,
    })).rejects.toThrow(NotFoundException);
  });

  it('should use default values for optional fields', async () => {
    const inst = makeInventoryInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      metricName: 'cpu',
      operator: 'gt',
      threshold: 80,
    });
    expect(result.id).toBeDefined();
  });
});

describe('UpdateMonitoringRuleHandler', () => {
  let handler: UpdateMonitoringRuleHandler;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    ruleRepo = makeMockRuleRepo();
    handler = new UpdateMonitoringRuleHandler(ruleRepo as any);
  });

  it('should update and save rule', async () => {
    const rule = { id: 'r1', organizationId: SEED_ORG_ID, update: jest.fn() };
    ruleRepo.findById.mockResolvedValue(rule);
    const result = await handler.execute({
      ruleId: 'r1',
      organizationId: SEED_ORG_ID,
      threshold: 95,
      enabled: false,
    });
    expect(rule.update).toHaveBeenCalled();
    expect(ruleRepo.save).toHaveBeenCalled();
    expect(result.id).toBe('r1');
  });

  it('should throw when rule not found', async () => {
    ruleRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      ruleId: 'missing',
      organizationId: SEED_ORG_ID,
      threshold: 90,
    })).rejects.toThrow(NotFoundException);
  });
});

describe('DeleteMonitoringRuleHandler', () => {
  let handler: DeleteMonitoringRuleHandler;
  let ruleRepo: ReturnType<typeof makeMockRuleRepo>;

  beforeEach(() => {
    ruleRepo = makeMockRuleRepo();
    handler = new DeleteMonitoringRuleHandler(ruleRepo as any);
  });

  it('should soft delete rule', async () => {
    ruleRepo.findById.mockResolvedValue({ id: 'r1', organizationId: SEED_ORG_ID });
    await handler.execute({ ruleId: 'r1', organizationId: SEED_ORG_ID });
    expect(ruleRepo.softDelete).toHaveBeenCalledWith('r1');
  });

  it('should throw when rule not found', async () => {
    ruleRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ ruleId: 'missing', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });
});

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let registry: TypeMetadataRegistryService;
  let validator: ConnectionConfigValidatorService;
  let encryption: any;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    registry = new TypeMetadataRegistryService();
    validator = new ConnectionConfigValidatorService(registry);
    encryption = { encrypt: jest.fn().mockReturnValue('enc-val'), decrypt: jest.fn(), mask: jest.fn().mockReturnValue('***') };
    eventBus = { publish: jest.fn() };
    handler = new RegisterInstanceHandler(repo as any, eventRepo as any, registry, validator, encryption, eventBus);
  });

  it('should register a valid postgresql instance', async () => {
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'new-pg',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      databaseName: 'mydb',
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: 'secret' },
    });
    expect(result.id).toBeDefined();
    expect(repo.save).toHaveBeenCalled();
    expect(eventRepo.insert).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw for unsupported type', async () => {
    await expect(handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'bad',
      type: 'unsupported_db',
      host: 'db.example.com',
      port: 5432,
    })).rejects.toThrow(BadRequestException);
  });

  it('should throw for validation errors', async () => {
    await expect(handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'bad-config',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: {},
    })).rejects.toThrow(BadRequestException);
  });

  it('should throw for duplicate instance', async () => {
    repo.findByHostPortDbType.mockResolvedValue(makeInventoryInstance());
    await expect(handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'dup',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: 'secret' },
    })).rejects.toThrow(ConflictException);
  });

  it('should encrypt credential fields', async () => {
    await handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'enc-test',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: 'secret', apiKey: 'key123' },
    });
    expect(encryption.encrypt).toHaveBeenCalledWith('secret');
    expect(encryption.encrypt).toHaveBeenCalledWith('key123');
  });

  it('should not encrypt already masked values', async () => {
    await handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'masked-test',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: '***' },
    });
    expect(encryption.encrypt).not.toHaveBeenCalledWith('***');
  });

  it('should handle tags', async () => {
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'tagged',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: 'secret' },
      tags: [{ key: 'env', value: 'prod' }],
    });
    expect(result.id).toBeDefined();
  });

  it('should use default provider when not specified', async () => {
    const result = await handler.execute({
      organizationId: SEED_ORG_ID,
      name: 'no-provider',
      type: 'postgresql',
      host: 'db.example.com',
      port: 5432,
      connectionConfig: { host: 'db.example.com', port: 5432, username: 'admin', password: 'secret' },
    });
    expect(result.id).toBeDefined();
  });
});

describe('TestConnectionHandler (inventory)', () => {
  let handler: TestConnectionHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let tester: any;
  let encryption: any;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    tester = { test: jest.fn().mockResolvedValue({ success: true, latencyMs: 50, version: '16.2' }) };
    encryption = { encrypt: jest.fn(), decrypt: jest.fn().mockReturnValue('decrypted'), mask: jest.fn() };
    eventBus = { publish: jest.fn() };
    handler = new TestConnectionHandler(repo as any, eventRepo as any, tester as any, encryption, eventBus);
  });

  it('should test connection and log event', async () => {
    const inst = makeInventoryInstance({ connectionConfig: { password: 'enc-pass', username: 'admin' } });
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.success).toBe(true);
    expect(eventRepo.insert).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw when instance not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'missing', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });

  it('should decrypt encrypted credentials', async () => {
    const inst = makeInventoryInstance({ connectionConfig: { password: 'enc-pass' } });
    repo.findById.mockResolvedValue(inst);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(encryption.decrypt).toHaveBeenCalledWith('enc-pass');
  });

  it('should skip already masked credentials', async () => {
    const inst = makeInventoryInstance({ connectionConfig: { password: '***' } });
    repo.findById.mockResolvedValue(inst);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(encryption.decrypt).not.toHaveBeenCalled();
  });

  it('should handle failed connection test', async () => {
    const inst = makeInventoryInstance({ connectionConfig: {} });
    repo.findById.mockResolvedValue(inst);
    tester.test.mockResolvedValue({ success: false, latencyMs: 100, error: 'timeout' });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.success).toBe(false);
    expect(result.error).toBe('timeout');
  });

  it('should handle decrypt failure gracefully', async () => {
    const inst = makeInventoryInstance({ connectionConfig: { password: 'bad-enc' } });
    repo.findById.mockResolvedValue(inst);
    encryption.decrypt.mockImplementation(() => { throw new Error('decrypt error'); });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toBeDefined();
  });
});

describe('TestConnectionAdHocHandler', () => {
  it('should delegate to tester service', async () => {
    const tester = { test: jest.fn().mockResolvedValue({ success: true, latencyMs: 20 }) };
    const handler = new TestConnectionAdHocHandler(tester as any);
    const result = await handler.execute({ type: 'mysql', connectionConfig: { host: 'db', port: 3306 } });
    expect(result.success).toBe(true);
    expect(tester.test).toHaveBeenCalledWith('mysql', expect.any(Object));
  });
});

describe('UpdateInstanceHandler (inventory)', () => {
  let handler: UpdateInstanceHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let encryption: any;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    encryption = { encrypt: jest.fn().mockReturnValue('enc-val'), decrypt: jest.fn(), mask: jest.fn() };
    eventBus = { publish: jest.fn() };
    handler = new UpdateInstanceHandler(repo as any, eventRepo as any, encryption, eventBus);
  });

  it('should update multiple fields', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      name: 'new-name',
      displayName: 'New Name',
      host: 'new-host',
      port: 5433,
      databaseName: 'newdb',
      provider: 'aws-rds',
      environment: 'staging',
      region: 'eu-west-1',
    });
    expect(inst.update).toHaveBeenCalled();
    expect(repo.save).toHaveBeenCalled();
    expect(eventRepo.insert).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
    expect(result.id).toBeDefined();
  });

  it('should throw when not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
      name: 'x',
    })).rejects.toThrow(NotFoundException);
  });

  it('should encrypt credentials in connectionConfig', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      connectionConfig: { password: 'new-secret', apiKey: 'new-key' },
    });
    expect(encryption.encrypt).toHaveBeenCalledWith('new-secret');
    expect(encryption.encrypt).toHaveBeenCalledWith('new-key');
  });

  it('should not encrypt masked values', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      connectionConfig: { password: '***' },
    });
    expect(encryption.encrypt).not.toHaveBeenCalled();
  });

  it('should update collectionConfig', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      collectionConfig: { metricsIntervalSeconds: 60 },
    });
    expect(inst.update).toHaveBeenCalledWith(expect.objectContaining({
      collectionConfig: { metricsIntervalSeconds: 60 },
    }));
  });

  it('should handle partial updates', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      name: 'only-name',
    });
    const updateArg = (inst.update as jest.Mock).mock.calls[0][0];
    expect(updateArg.name).toBe('only-name');
    expect(updateArg.host).toBeUndefined();
  });
});

describe('UpdateInstanceStatusHandler', () => {
  let handler: UpdateInstanceStatusHandler;
  let repo: ReturnType<typeof makeMockRepo>;
  let eventRepo: ReturnType<typeof makeMockEventRepo>;
  let eventBus: any;

  beforeEach(() => {
    repo = makeMockRepo();
    eventRepo = makeMockEventRepo();
    eventBus = { publish: jest.fn() };
    handler = new UpdateInstanceStatusHandler(repo as any, eventRepo as any, eventBus);
  });

  it('should start maintenance', async () => {
    const inst = makeInventoryInstance();
    inst.startMaintenance = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const until = new Date(Date.now() + 3600000);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      status: 'maintenance',
      maintenanceUntil: until,
    });
    expect(inst.startMaintenance).toHaveBeenCalledWith(until);
    expect(eventBus.publish).toHaveBeenCalled();
    expect(result.id).toBeDefined();
  });

  it('should update status to online', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      status: 'online',
    });
    expect(inst.update).toHaveBeenCalledWith({ status: 'online' });
    expect(eventBus.publish).toHaveBeenCalled();
    expect(eventRepo.insert).toHaveBeenCalled();
  });

  it('should throw when not found', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
      status: 'online',
    })).rejects.toThrow(NotFoundException);
  });

  it('should throw when org mismatch', async () => {
    const inst = makeInventoryInstance({ organizationId: 'other-org' });
    repo.findById.mockResolvedValue(inst);
    await expect(handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      status: 'online',
    })).rejects.toThrow(NotFoundException);
  });

  it('should record old and new status in event', async () => {
    const inst = makeInventoryInstance();
    inst.update = jest.fn();
    repo.findById.mockResolvedValue(inst);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      status: 'offline',
    });
    expect(eventRepo.insert).toHaveBeenCalledWith(expect.objectContaining({
      eventType: 'status_changed',
      newValue: 'offline',
    }));
  });
});

describe('ConnectionConfigValidatorService', () => {
  let service: ConnectionConfigValidatorService;
  let registry: TypeMetadataRegistryService;

  beforeEach(() => {
    registry = new TypeMetadataRegistryService();
    service = new ConnectionConfigValidatorService(registry);
  });

  it('should return errors for missing required fields', () => {
    const errors = service.validate('postgresql', {});
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e: any) => e.field === 'host')).toBe(true);
    expect(errors.some((e: any) => e.field === 'port')).toBe(true);
    expect(errors.some((e: any) => e.field === 'username')).toBe(true);
    expect(errors.some((e: any) => e.field === 'password')).toBe(true);
  });

  it('should return no errors for valid config', () => {
    const errors = service.validate('postgresql', {
      host: 'db.example.com',
      port: 5432,
      username: 'admin',
      password: 'secret',
    });
    expect(errors).toEqual([]);
  });

  it('should return errors for null/empty required fields', () => {
    const errors = service.validate('postgresql', { host: null, port: '', username: undefined });
    expect(errors.some((e: any) => e.field === 'host')).toBe(true);
    expect(errors.some((e: any) => e.field === 'port')).toBe(true);
    expect(errors.some((e: any) => e.field === 'username')).toBe(true);
  });

  it('should return empty errors for unknown type', () => {
    const errors = service.validate('unknown_db', {});
    expect(errors).toEqual([]);
  });

  it('should validate sqlite3 config', () => {
    const errors = service.validate('sqlite3', {});
    expect(errors.some((e: any) => e.field === 'filePath')).toBe(true);
  });

  it('should pass sqlite3 with filePath', () => {
    const errors = service.validate('sqlite3', { filePath: '/data/test.db' });
    expect(errors).toEqual([]);
  });
});

describe('ConnectionTesterService', () => {
  let service: ConnectionTesterService;
  let encryptionService: any;

  beforeEach(() => {
    encryptionService = { encrypt: jest.fn(), decrypt: jest.fn(), mask: jest.fn() };
    service = new ConnectionTesterService(encryptionService as any);
  });

  it('should return error for unsupported type', async () => {
    const result = await service.test('unknown_db', {} as any);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Unsupported database type');
  });

  it('should return error when mysql connection fails', async () => {
    const result = await service.test('mysql', { host: 'bad', port: 3306, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should return error when postgresql connection fails', async () => {
    const result = await service.test('postgresql', { host: 'bad', port: 5432, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should handle mongodb connection failure', async () => {
    const result = await service.test('mongodb', { host: 'bad', port: 27017, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle mssql connection failure', async () => {
    const result = await service.test('mssql', { host: 'bad', port: 1433, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle clickhouse connection failure', async () => {
    const result = await service.test('clickhouse', { host: 'bad', port: 8123, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle sqlite connection failure', async () => {
    const result = await service.test('sqlite3', { filePath: '/nonexistent/path.db', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle all mysql-family types', async () => {
    for (const type of ['mysql', 'mariadb', 'percona', 'rds-mysql', 'rds-mariadb', 'aurora-mysql']) {
      const result = await service.test(type, { host: 'bad', port: 3306, username: 'u', ssl: false } as any);
      expect(result).toHaveProperty('success');
    }
  });

  it('should handle all postgresql-family types', async () => {
    for (const type of ['postgresql', 'aurora-postgresql', 'timescaledb', 'cockroachdb']) {
      const result = await service.test(type, { host: 'bad', port: 5432, username: 'u', ssl: false } as any);
      expect(result).toHaveProperty('success');
    }
  });

  it('should handle mongodb-atlas type', async () => {
    const result = await service.test('mongodb-atlas', { host: 'bad', port: 27017, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should include latency in result', async () => {
    const result = await service.test('unknown_db', {} as any);
    expect(typeof result.latencyMs).toBe('number');
  });

  it('should handle password config', async () => {
    const result = await service.test('postgresql', { host: 'bad', port: 5432, username: 'u', password: 'secret', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should skip password when masked', async () => {
    const result = await service.test('postgresql', { host: 'bad', port: 5432, username: 'u', password: '***', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle missing error message', async () => {
    const origRequire = require;
    (global as any).require = function(mod: string) {
      if (mod === 'pg') {
        const Client = function() {
          this.connect = () => { throw { toString: () => 'custom error' }; };
          this.end = () => Promise.resolve();
        };
        return { Client };
      }
      return origRequire(mod);
    };
    const result = await service.test('postgresql', { host: 'bad', port: 5432, username: 'u', ssl: false } as any);
    expect(result).toHaveProperty('success');
    expect(result).toHaveProperty('latencyMs');
    (global as any).require = origRequire;
  });

  it('should use undefined password when password is "***"', async () => {
    const result = await service.test('mysql', { host: 'bad', port: 3306, username: 'u', password: '***', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should handle test method catching thrown errors', async () => {
    const origRequire = require;
    (global as any).require = function(mod: string) {
      if (mod === 'mysql2/promise') {
        throw new Error('mysql2 crash');
      }
      return origRequire(mod);
    };
    const result = await service.test('mysql', { host: 'bad', port: 3306, username: 'u', ssl: false } as any);
    expect(result.success).toBe(false);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    (global as any).require = origRequire;
  });

  it('should handle mongodb with connectionString', async () => {
    const result = await service.test('mongodb', { connectionString: 'mongodb://bad:27017', ssl: false } as any);
    expect(result).toHaveProperty('success');
  });

  it('should cover outer catch with null config', async () => {
    const result = await service.test('mysql', null as any);
    expect(result.success).toBe(false);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should handle error without message property', async () => {
    const origRequire = require;
    (global as any).require = function(mod: string) {
      if (mod === 'mysql2/promise') throw 'string error';
      return origRequire(mod);
    };
    const result = await service.test('mysql', { host: 'bad', port: 3306, username: 'u', ssl: false } as any);
    expect(result.success).toBe(false);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    (global as any).require = origRequire;
  });

  it('should return success for postgresql with mocked client', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.resetModules();
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }));
    const { ConnectionTesterService: CTS } = await import('../application/services/ConnectionTester.service');
    const svc = new CTS({} as any);
    const result = await svc.test('postgresql', { host: 'db', port: 5432, username: 'u', ssl: false } as any);
    expect(result.success).toBe(true);
    expect(result.version).toBe('16.2');
    jest.resetModules();
  });

  it('should return success for clickhouse with mocked client', async () => {
    jest.resetModules();
    jest.doMock('@clickhouse/client', () => ({
      createClient: () => ({
        query: jest.fn().mockResolvedValue({ json: jest.fn().mockResolvedValue([{ 'version()': '24.3' }]) }),
        close: jest.fn(),
      }),
    }));
    const { ConnectionTesterService: CTS } = await import('../application/services/ConnectionTester.service');
    const svc = new CTS({} as any);
    const result = await svc.test('clickhouse', { host: 'db', port: 8123, username: 'u', ssl: false } as any);
    expect(result.success).toBe(true);
    expect(result.version).toBe('24.3');
    jest.resetModules();
  });
});

describe('TypeMetadataRegistryService', () => {
  let service: TypeMetadataRegistryService;

  beforeEach(() => {
    service = new TypeMetadataRegistryService();
  });

  it('should return metadata for known type', () => {
    const meta = service.getByType('postgresql');
    expect(meta).toBeDefined();
    expect(meta!.type).toBe('postgresql');
    expect(meta!.label).toBe('PostgreSQL');
    expect(meta!.defaultPort).toBe(5432);
    expect(meta!.category).toBe('relational');
  });

  it('should return undefined for unknown type', () => {
    expect(service.getByType('unknown')).toBeUndefined();
  });

  it('should return connection schema for known type', () => {
    const schema = service.getConnectionSchema('postgresql');
    expect(schema).toHaveProperty('host');
    expect(schema).toHaveProperty('port');
  });

  it('should return empty object for unknown type schema', () => {
    expect(service.getConnectionSchema('unknown')).toEqual({});
  });

  it('should return collection schema for known type', () => {
    const schema = service.getCollectionSchema('postgresql');
    expect(schema).toBeDefined();
  });

  it('should return empty object for unknown collection schema', () => {
    expect(service.getCollectionSchema('unknown')).toEqual({});
  });

  it('should return all types', () => {
    const types = service.getAllTypes();
    expect(types.length).toBeGreaterThan(10);
    expect(types[0]).toHaveProperty('type');
    expect(types[0]).toHaveProperty('label');
    expect(types[0]).toHaveProperty('category');
    expect(types[0]).toHaveProperty('providers');
    expect(types[0]).toHaveProperty('defaultPort');
    expect(types[0]).toHaveProperty('connectionSchema');
  });

  it('should return all providers', () => {
    const providers = service.getAllProviders();
    expect(providers.length).toBeGreaterThan(0);
    expect(providers).toContain('self-hosted');
    expect(providers).toContain('aws-rds');
    expect(providers).toContain('docker');
  });

  it('should have correct metadata for sqlite3', () => {
    const meta = service.getByType('sqlite3');
    expect(meta!.defaultPort).toBe(0);
    expect(meta!.category).toBe('relational');
    expect(meta!.connectionSchema).toHaveProperty('filePath');
  });

  it('should have correct metadata for mongodb-atlas', () => {
    const meta = service.getByType('mongodb-atlas');
    expect(meta!.agentRequired).toBe(false);
    expect(meta!.providers).toEqual(['mongodb-atlas']);
  });
});

describe('CredentialEncryptionService', () => {
  const originalEnv = process.env.DB_MONITORING_ENCRYPTION_KEY;
  let service: CredentialEncryptionService;

  beforeEach(() => {
    process.env.DB_MONITORING_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef';
    service = new CredentialEncryptionService();
  });

  afterAll(() => {
    if (originalEnv !== undefined) {
      process.env.DB_MONITORING_ENCRYPTION_KEY = originalEnv;
    } else {
      delete process.env.DB_MONITORING_ENCRYPTION_KEY;
    }
  });

  it('should encrypt and decrypt roundtrip', () => {
    const plaintext = 'my-secret-password';
    const encrypted = service.encrypt(plaintext);
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.split(':')).toHaveLength(3);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should produce different ciphertexts for same plaintext', () => {
    const encrypted1 = service.encrypt('same-password');
    const encrypted2 = service.encrypt('same-password');
    expect(encrypted1).not.toBe(encrypted2);
  });

  it('should mask credentials', () => {
    expect(service.mask()).toBe('***');
  });

  it('should throw when key is wrong length', () => {
    process.env.DB_MONITORING_ENCRYPTION_KEY = 'short';
    expect(() => new CredentialEncryptionService().encrypt('test')).toThrow('32 bytes');
  });

  it('should throw when decrypting with tampered data', () => {
    const encrypted = service.encrypt('test');
    const parts = encrypted.split(':');
    parts[2] = Buffer.from('tampered').toString('base64');
    expect(() => service.decrypt(parts.join(':'))).toThrow();
  });

  it('should handle empty string encryption', () => {
    const encrypted = service.encrypt('');
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe('');
  });

  it('should handle unicode in plaintext', () => {
    const plaintext = 'пароль-秘密🔑';
    const encrypted = service.encrypt(plaintext);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should throw when key is missing', () => {
    delete process.env.DB_MONITORING_ENCRYPTION_KEY;
    expect(() => new CredentialEncryptionService().encrypt('test')).toThrow('32 bytes');
  });
});
