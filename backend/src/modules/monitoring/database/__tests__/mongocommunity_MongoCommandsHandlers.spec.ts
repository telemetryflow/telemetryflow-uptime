import {
  SyncMongoInstanceCommand,
  SyncMongoInstanceHandler,
  AnalyzeMongoQueryCommand,
  AnalyzeMongoQueryHandler,
  AnalyzeMongoCollectionCommand,
  AnalyzeMongoCollectionHandler,
  DeleteMongoInstanceCommand,
  DeleteMongoInstanceHandler,
} from '../db-mongodb-community/application/commands/index';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('SyncMongoInstanceHandler', () => {
  let handler: SyncMongoInstanceHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = {
      findAll: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };
    handler = new SyncMongoInstanceHandler(instanceRepo);
  });

  it('should create new instance when not found', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    const result = await handler.execute(new SyncMongoInstanceCommand(
      SEED_ORG_ID, 'mongo1.example.com:27017', 'rs0', 'PRIMARY', '7.0.0', false, { uptime: 3600 },
    ));

    expect(result).toEqual({ id: 'inst-new' });
    expect(instanceRepo.save).toHaveBeenCalledWith(expect.objectContaining({
      organizationId: SEED_ORG_ID,
      instanceAddress: 'mongo1.example.com:27017',
      replicaSet: 'rs0',
      memberState: 'PRIMARY',
      mongodbVersion: '7.0.0',
      isMongos: false,
      status: 'healthy',
      metadata: { uptime: 3600 },
    }));
  });

  it('should update existing instance when found', async () => {
    const existing = { id: 'inst-001', metadata: { uptime: 1000 }, replicaSet: 'rs0', memberState: 'SECONDARY', mongodbVersion: '6.0.0', isMongos: false };
    instanceRepo.findAll.mockResolvedValue({ instances: [existing], total: 1 });
    instanceRepo.update.mockResolvedValue(undefined);

    const result = await handler.execute(new SyncMongoInstanceCommand(
      SEED_ORG_ID, 'mongo1.example.com:27017', 'rs0', 'PRIMARY', '7.0.0', false, { uptime: 3600 },
    ));

    expect(result).toEqual({ id: 'inst-001' });
    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', expect.objectContaining({
      replicaSet: 'rs0',
      memberState: 'PRIMARY',
      mongodbVersion: '7.0.0',
      status: 'healthy',
    }));
    const updateCall = instanceRepo.update.mock.calls[0][1];
    expect(updateCall.metadata).toEqual({ uptime: 3600 });
  });

  it('should preserve existing fields when optional params not provided on update', async () => {
    const existing = { id: 'inst-001', metadata: { key: 'val' }, replicaSet: 'rs0', memberState: 'PRIMARY', mongodbVersion: '7.0', isMongos: false };
    instanceRepo.findAll.mockResolvedValue({ instances: [existing], total: 1 });
    instanceRepo.update.mockResolvedValue(undefined);

    await handler.execute(new SyncMongoInstanceCommand(SEED_ORG_ID, 'mongo1.example.com:27017'));

    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', expect.objectContaining({
      replicaSet: 'rs0',
      memberState: 'PRIMARY',
      mongodbVersion: '7.0',
      isMongos: false,
    }));
  });

  it('should use defaults when creating new instance without optional fields', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });
    instanceRepo.save.mockResolvedValue({ id: 'inst-new' });

    await handler.execute(new SyncMongoInstanceCommand(SEED_ORG_ID, 'mongo2.example.com:27017'));

    expect(instanceRepo.save).toHaveBeenCalledWith(expect.objectContaining({
      replicaSet: null,
      memberState: 'unknown',
      mongodbVersion: null,
      isMongos: false,
      metadata: {},
    }));
  });

  it('should merge metadata on update', async () => {
    const existing = { id: 'inst-001', metadata: { a: 1, b: 2 }, replicaSet: null, memberState: null, mongodbVersion: null, isMongos: false };
    instanceRepo.findAll.mockResolvedValue({ instances: [existing], total: 1 });
    instanceRepo.update.mockResolvedValue(undefined);

    await handler.execute(new SyncMongoInstanceCommand(
      SEED_ORG_ID, 'mongo1:27017', undefined, undefined, undefined, undefined, { b: 3, c: 4 },
    ));

    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', expect.objectContaining({
      metadata: { a: 1, b: 3, c: 4 },
    }));
  });

  it('should keep existing metadata when no metadata provided on update', async () => {
    const existing = { id: 'inst-001', metadata: { a: 1 }, replicaSet: null, memberState: null, mongodbVersion: null, isMongos: false };
    instanceRepo.findAll.mockResolvedValue({ instances: [existing], total: 1 });
    instanceRepo.update.mockResolvedValue(undefined);

    await handler.execute(new SyncMongoInstanceCommand(SEED_ORG_ID, 'mongo1:27017'));

    expect(instanceRepo.update).toHaveBeenCalledWith('inst-001', expect.objectContaining({
      metadata: { a: 1 },
    }));
  });
});

describe('AnalyzeMongoQueryHandler', () => {
  let handler: AnalyzeMongoQueryHandler;

  beforeEach(() => {
    handler = new AnalyzeMongoQueryHandler();
  });

  it('should return analysis with fingerprint', async () => {
    const result = await handler.execute(new AnalyzeMongoQueryCommand('inst-001', SEED_ORG_ID, 'fp-abc123'));
    expect(result.instanceId).toBe('inst-001');
    expect(result.fingerprint).toBe('fp-abc123');
    expect(result.analysis.summary).toContain('fp-abc123');
    expect(result.analysis.findings).toHaveLength(1);
    expect(result.analysis.findings[0].severity).toBe('info');
    expect(result.analysis.indexSuggestions).toEqual([]);
    expect(result.suggestions).toEqual([]);
  });

  it('should include queryRewrite when queryText provided', async () => {
    const result = await handler.execute(new AnalyzeMongoQueryCommand('inst-001', SEED_ORG_ID, 'fp-1', 'SELECT * FROM users'));
    expect(result.analysis.queryRewrite).not.toBeNull();
    expect(result.analysis.queryRewrite!.original).toBe('SELECT * FROM users');
    expect(result.analysis.queryRewrite!.suggested).toBeNull();
  });

  it('should return null queryRewrite when no queryText', async () => {
    const result = await handler.execute(new AnalyzeMongoQueryCommand('inst-001', SEED_ORG_ID, 'fp-1'));
    expect(result.analysis.queryRewrite).toBeNull();
  });
});

describe('AnalyzeMongoCollectionHandler', () => {
  let handler: AnalyzeMongoCollectionHandler;

  beforeEach(() => {
    handler = new AnalyzeMongoCollectionHandler();
  });

  it('should return collection analysis', async () => {
    const result = await handler.execute(new AnalyzeMongoCollectionCommand('inst-001', SEED_ORG_ID, 'mydb', 'users'));
    expect(result.instanceId).toBe('inst-001');
    expect(result.database).toBe('mydb');
    expect(result.collection).toBe('users');
    expect(result.analysis.summary).toContain('mydb.users');
    expect(result.analysis.findings).toHaveLength(1);
    expect(result.analysis.findings[0].severity).toBe('info');
    expect(result.analysis.indexSuggestions).toEqual([]);
    expect(result.analysis.schemaObservations).toEqual([]);
    expect(result.suggestions).toEqual([]);
  });
});

describe('DeleteMongoInstanceHandler', () => {
  let handler: DeleteMongoInstanceHandler;
  let instanceRepo: any;

  beforeEach(() => {
    instanceRepo = { findById: jest.fn(), delete: jest.fn() };
    handler = new DeleteMongoInstanceHandler(instanceRepo);
  });

  it('should delete instance when found', async () => {
    instanceRepo.findById.mockResolvedValue({ id: 'inst-001', organizationId: SEED_ORG_ID });
    instanceRepo.delete.mockResolvedValue(undefined);

    const result = await handler.execute(new DeleteMongoInstanceCommand('inst-001', SEED_ORG_ID));
    expect(result).toEqual({ id: 'inst-001', deleted: true });
    expect(instanceRepo.delete).toHaveBeenCalledWith('inst-001', SEED_ORG_ID);
  });

  it('should return deleted false when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const result = await handler.execute(new DeleteMongoInstanceCommand('inst-999', SEED_ORG_ID));
    expect(result).toEqual({ id: 'inst-999', deleted: false });
    expect(instanceRepo.delete).not.toHaveBeenCalled();
  });
});
