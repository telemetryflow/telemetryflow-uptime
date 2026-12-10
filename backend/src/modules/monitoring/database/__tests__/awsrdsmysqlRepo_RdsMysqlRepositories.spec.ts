/**
 * RDS MySQL TypeORM Repositories — Unit Tests
 *
 * Covers:
 *  - TypeormRdsMysqlInstanceRepository: findAll/findById/findByOrgAndIdentifier/
 *    findReplicas/save/update/softDelete/findAllEnabled
 *  - TypeormAwsCredentialRepository: findAll/findById/findByName/save/update/softDelete
 *
 * Dependencies are mocked at the TypeORM Repository level so no DB is required.
 */
import { TypeormRdsMysqlInstanceRepository } from '../db-aws-rds-mysql/infrastructure/persistence/repositories/typeorm-rds-mysql-instance.repository';
import { TypeormAwsCredentialRepository } from '../db-aws-rds-mysql/infrastructure/persistence/repositories/typeorm-aws-credential.repository';
import { RdsMysqlInstanceEntity } from '../db-aws-rds-mysql/infrastructure/persistence/entities/RdsMysqlInstance.entity';
import { AwsCredentialEntity } from '../db-aws-rds-mysql/infrastructure/persistence/entities/AwsCredential.entity';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CRED_ID = 'c0000000-0000-0000-0000-000000000002';

// ---------------------------------------------------------------------------
// Mock factories — build a chainable TypeORM Repository stub
// ---------------------------------------------------------------------------

function makeQueryBuilder(result: { items: any[]; total?: number } = { items: [], total: 0 }) {
  const qb: any = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([result.items, result.total ?? result.items.length]),
    getMany: jest.fn().mockResolvedValue(result.items),
  };
  return qb;
}

function makeInstanceRepoMock(opts: {
  findAllResult?: { items: any[]; total: number };
  findOneResult?: any;
  replicas?: any[];
  enabled?: any[];
} = {}) {
  // Each call to createQueryBuilder gets a fresh chainable builder so the
  // (single) shared TypeORM Repository stub supports concurrent test setups
  // and avoids cross-test bleed between findAll and findReplicas.
  const buildQb = (result: { items: any[]; total?: number }) => {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([result.items, result.total ?? result.items.length]),
      getMany: jest.fn().mockResolvedValue(result.items),
    };
    return qb;
  };

  let findAllQb = buildQb(opts.findAllResult ?? { items: [], total: 0 });
  let replicasQb = buildQb({ items: opts.replicas ?? [] });
  // Toggle which builder the next createQueryBuilder returns so we can isolate
  // the findReplicas path from the findAll path.
  let nextAliasIsReplicas = false;

  const repo: any = {
    createQueryBuilder: jest.fn(() => {
      // Both findAll and findReplicas use alias 'i'. Return the replicas
      // builder when the test set the flag, otherwise the findAll builder.
      if (nextAliasIsReplicas) {
        nextAliasIsReplicas = false;
        return replicasQb;
      }
      return findAllQb;
    }),
    findOne: jest.fn().mockResolvedValue(opts.findOneResult ?? null),
    create: jest.fn((data: any) => ({ ...data })),
    save: jest.fn((entity: any) => Promise.resolve({ ...entity, id: entity.id ?? 'new-id' })),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    find: jest.fn().mockResolvedValue(opts.enabled ?? []),
  };

  return {
    repo,
    qbFindAll: findAllQb,
    qbReplicas: replicasQb,
    setReplicasMode: () => { nextAliasIsReplicas = true; },
  };
}

function makeCredentialRepoMock(opts: {
  findAndCountResult?: { items: any[]; total: number };
  findOneResult?: any;
} = {}) {
  const repo: any = {
    findAndCount: jest.fn().mockResolvedValue([
      opts.findAndCountResult?.items ?? [],
      opts.findAndCountResult?.total ?? 0,
    ]),
    findOne: jest.fn().mockResolvedValue(opts.findOneResult ?? null),
    create: jest.fn((data: any) => ({ ...data })),
    save: jest.fn((entity: any) => Promise.resolve({ ...entity, id: entity.id ?? 'new-id' })),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  return { repo };
}

const sampleInstance = (overrides: Partial<RdsMysqlInstanceEntity> = {}): RdsMysqlInstanceEntity =>
  ({
    id: 'inst-001',
    organizationId: ORG_ID,
    credentialId: CRED_ID,
    dbInstanceIdentifier: 'prod-mysql-1',
    engine: 'mysql',
    dbStatus: 'available',
    collectionEnabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as RdsMysqlInstanceEntity;

const sampleCredential = (overrides: Partial<AwsCredentialEntity> = {}): AwsCredentialEntity =>
  ({
    id: 'cred-001',
    organizationId: ORG_ID,
    name: 'aws-prod',
    credentialType: 'access_key',
    region: 'us-east-1',
    isValid: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as AwsCredentialEntity;

// ---------------------------------------------------------------------------
// TypeormRdsMysqlInstanceRepository
// ---------------------------------------------------------------------------

describe('TypeormRdsMysqlInstanceRepository', () => {
  let service: TypeormRdsMysqlInstanceRepository;
  let mocks: ReturnType<typeof makeInstanceRepoMock>;

  beforeEach(() => {
    mocks = makeInstanceRepoMock();
    service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);
  });

  describe('findAll', () => {
    it('returns paginated items scoped by organizationId', async () => {
      const items = [sampleInstance()];
      mocks = makeInstanceRepoMock({ findAllResult: { items, total: 1 } });
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.findAll(ORG_ID, undefined, 1, 20);

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(mocks.qbFindAll.where).toHaveBeenCalledWith('i.organizationId = :orgId', { orgId: ORG_ID });
      expect(mocks.qbFindAll.andWhere).toHaveBeenCalledWith('i.deletedAt IS NULL');
      expect(mocks.qbFindAll.orderBy).toHaveBeenCalledWith('i.createdAt', 'DESC');
      expect(mocks.qbFindAll.skip).toHaveBeenCalledWith(0);
      expect(mocks.qbFindAll.take).toHaveBeenCalledWith(20);
    });

    it('applies status and engine filters when provided', async () => {
      const result = await service.findAll(ORG_ID, { status: 'available', engine: 'mysql' }, 2, 5);

      expect(mocks.qbFindAll.andWhere).toHaveBeenCalledWith('i.dbStatus = :status', { status: 'available' });
      expect(mocks.qbFindAll.andWhere).toHaveBeenCalledWith('i.engine = :engine', { engine: 'mysql' });
      expect(mocks.qbFindAll.skip).toHaveBeenCalledWith(5);
      expect(mocks.qbFindAll.take).toHaveBeenCalledWith(5);
      expect(result.total).toBe(0);
    });

    it('computes skip from page and limit on later pages', async () => {
      await service.findAll(ORG_ID, undefined, 3, 10);
      expect(mocks.qbFindAll.skip).toHaveBeenCalledWith(20);
    });
  });

  describe('findById', () => {
    it('delegates to repo.findOne with id + organizationId', async () => {
      const entity = sampleInstance();
      mocks.repo.findOne.mockResolvedValue(entity);
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.findById('inst-001', ORG_ID);

      expect(mocks.repo.findOne).toHaveBeenCalledWith({ where: { id: 'inst-001', organizationId: ORG_ID } });
      expect(result).toEqual(entity);
    });

    it('returns null when not found', async () => {
      const result = await service.findById('missing', ORG_ID);
      expect(result).toBeNull();
    });
  });

  describe('findByOrgAndIdentifier', () => {
    it('queries by organizationId, credentialId and dbInstanceIdentifier', async () => {
      const entity = sampleInstance();
      mocks.repo.findOne.mockResolvedValue(entity);
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.findByOrgAndIdentifier(ORG_ID, CRED_ID, 'prod-mysql-1');

      expect(mocks.repo.findOne).toHaveBeenCalledWith({
        where: {
          organizationId: ORG_ID,
          credentialId: CRED_ID,
          dbInstanceIdentifier: 'prod-mysql-1',
        },
      });
      expect(result).toEqual(entity);
    });
  });

  describe('findReplicas', () => {
    it('queries by sourceDbIdentifier with deletedAt filter', async () => {
      const replica = sampleInstance({ id: 'inst-002', isReadReplica: true });
      mocks = makeInstanceRepoMock({ replicas: [replica] });
      mocks.setReplicasMode();
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.findReplicas('prod-mysql-1', ORG_ID);

      expect(result).toHaveLength(1);
      expect(mocks.qbReplicas.andWhere).toHaveBeenCalledWith('i.sourceDbIdentifier = :source', { source: 'prod-mysql-1' });
      expect(mocks.qbReplicas.andWhere).toHaveBeenCalledWith('i.deletedAt IS NULL');
    });
  });

  describe('save', () => {
    it('creates and saves an entity from partial data', async () => {
      const data = { organizationId: ORG_ID, dbInstanceIdentifier: 'new-inst', engine: 'mysql' };
      const result = await service.save(data);

      expect(mocks.repo.create).toHaveBeenCalledWith(data);
      expect(mocks.repo.save).toHaveBeenCalled();
      expect(result.dbInstanceIdentifier).toBe('new-inst');
    });
  });

  describe('update', () => {
    it('invokes update then re-fetches the entity', async () => {
      const updated = sampleInstance({ dbStatus: 'stopped' });
      mocks.repo.findOne.mockResolvedValue(updated);
      mocks.repo.update.mockResolvedValue({ affected: 1 });
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.update('inst-001', ORG_ID, { dbStatus: 'stopped' });

      expect(mocks.repo.update).toHaveBeenCalledWith({ id: 'inst-001', organizationId: ORG_ID }, { dbStatus: 'stopped' });
      expect(mocks.repo.findOne).toHaveBeenCalledWith({ where: { id: 'inst-001', organizationId: ORG_ID } });
      expect(result.dbStatus).toBe('stopped');
    });
  });

  describe('softDelete', () => {
    it('performs a hard delete to free unique constraint', async () => {
      await service.softDelete('inst-001', ORG_ID);

      expect(mocks.repo.delete).toHaveBeenCalledWith({ id: 'inst-001', organizationId: ORG_ID });
    });
  });

  describe('findAllEnabled', () => {
    it('queries all collectionEnabled=true instances across organizations (system cron scope)', async () => {
      const enabled = [sampleInstance({ id: 'inst-en' })];
      mocks.repo.find.mockResolvedValue(enabled);
      service = new TypeormRdsMysqlInstanceRepository(mocks.repo as any);

      const result = await service.findAllEnabled();

      expect(mocks.repo.find).toHaveBeenCalledWith({
        where: { collectionEnabled: true },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('error paths', () => {
    it('propagates errors from createQueryBuilder.getManyAndCount', async () => {
      mocks.qbFindAll.getManyAndCount.mockRejectedValue(new Error('connection lost'));
      await expect(service.findAll(ORG_ID)).rejects.toThrow('connection lost');
    });

    it('propagates errors from repo.save', async () => {
      mocks.repo.save.mockRejectedValue(new Error('unique violation'));
      await expect(service.save({} as any)).rejects.toThrow('unique violation');
    });

    it('propagates errors from repo.delete', async () => {
      mocks.repo.delete.mockRejectedValue(new Error('fk constraint'));
      await expect(service.softDelete('inst-001', ORG_ID)).rejects.toThrow('fk constraint');
    });
  });
});

// ---------------------------------------------------------------------------
// TypeormAwsCredentialRepository
// ---------------------------------------------------------------------------

describe('TypeormAwsCredentialRepository', () => {
  let service: TypeormAwsCredentialRepository;
  let mocks: ReturnType<typeof makeCredentialRepoMock>;

  beforeEach(() => {
    mocks = makeCredentialRepoMock();
    service = new TypeormAwsCredentialRepository(mocks.repo as any);
  });

  describe('findAll', () => {
    it('returns paginated credentials with deletedAt=null filter', async () => {
      const items = [sampleCredential()];
      mocks = makeCredentialRepoMock({ findAndCountResult: { items, total: 1 } });
      service = new TypeormAwsCredentialRepository(mocks.repo as any);

      const result = await service.findAll(ORG_ID, 2, 10);

      expect(mocks.repo.findAndCount).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, deletedAt: null as any },
        skip: 10,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('uses default page and limit when omitted', async () => {
      await service.findAll(ORG_ID);
      expect(mocks.repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
    });
  });

  describe('findById', () => {
    it('queries by id + organizationId', async () => {
      const cred = sampleCredential();
      mocks.repo.findOne.mockResolvedValue(cred);
      service = new TypeormAwsCredentialRepository(mocks.repo as any);

      const result = await service.findById('cred-001', ORG_ID);

      expect(mocks.repo.findOne).toHaveBeenCalledWith({ where: { id: 'cred-001', organizationId: ORG_ID } });
      expect(result).toEqual(cred);
    });

    it('returns null when missing', async () => {
      const result = await service.findById('missing', ORG_ID);
      expect(result).toBeNull();
    });
  });

  describe('findByName', () => {
    it('queries by organizationId + name', async () => {
      const cred = sampleCredential();
      mocks.repo.findOne.mockResolvedValue(cred);
      service = new TypeormAwsCredentialRepository(mocks.repo as any);

      const result = await service.findByName(ORG_ID, 'aws-prod');

      expect(mocks.repo.findOne).toHaveBeenCalledWith({ where: { organizationId: ORG_ID, name: 'aws-prod' } });
      expect(result).toEqual(cred);
    });
  });

  describe('save', () => {
    it('creates and saves entity', async () => {
      const data = { organizationId: ORG_ID, name: 'new-cred', credentialType: 'access_key' };
      const result = await service.save(data);

      expect(mocks.repo.create).toHaveBeenCalledWith(data);
      expect(mocks.repo.save).toHaveBeenCalled();
      expect(result.name).toBe('new-cred');
    });
  });

  describe('update', () => {
    it('updates then re-fetches the entity', async () => {
      const updated = sampleCredential({ isValid: false });
      mocks.repo.findOne.mockResolvedValue(updated);
      mocks.repo.update.mockResolvedValue({ affected: 1 });
      service = new TypeormAwsCredentialRepository(mocks.repo as any);

      const result = await service.update('cred-001', ORG_ID, { isValid: false });

      expect(mocks.repo.update).toHaveBeenCalledWith({ id: 'cred-001', organizationId: ORG_ID }, { isValid: false });
      expect(result.isValid).toBe(false);
    });
  });

  describe('softDelete', () => {
    it('performs a hard delete to free unique constraint', async () => {
      await service.softDelete('cred-001', ORG_ID);
      expect(mocks.repo.delete).toHaveBeenCalledWith({ id: 'cred-001', organizationId: ORG_ID });
    });
  });

  describe('error paths', () => {
    it('propagates findAndCount errors', async () => {
      mocks.repo.findAndCount.mockRejectedValue(new Error('timeout'));
      await expect(service.findAll(ORG_ID)).rejects.toThrow('timeout');
    });

    it('propagates update errors', async () => {
      mocks.repo.update.mockRejectedValue(new Error('concurrent mod'));
      await expect(service.update('cred-001', ORG_ID, {})).rejects.toThrow('concurrent mod');
    });

    it('propagates delete errors', async () => {
      mocks.repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.softDelete('cred-001', ORG_ID)).rejects.toThrow('locked');
    });
  });
});

// ---------------------------------------------------------------------------
// Entity / mapper conversion smoke tests
// ---------------------------------------------------------------------------

describe('RdsMysqlInstanceEntity — shape verification', () => {
  it('accepts and exposes all persisted fields', () => {
    const e = sampleInstance({
      dbInstanceClass: 'db.t3.medium',
      allocatedStorage: 100,
      multiAz: true,
      performanceInsightsEnabled: true,
      readReplicaIdentifiers: ['replica-1'],
    });

    expect(e.organizationId).toBe(ORG_ID);
    expect(e.credentialId).toBe(CRED_ID);
    expect(e.dbInstanceIdentifier).toBe('prod-mysql-1');
    expect(e.engine).toBe('mysql');
    expect(e.dbInstanceClass).toBe('db.t3.medium');
    expect(e.multiAz).toBe(true);
    expect(e.readReplicaIdentifiers).toEqual(['replica-1']);
  });
});

describe('AwsCredentialEntity — shape verification', () => {
  it('accepts and exposes all persisted fields', () => {
    const e = sampleCredential({
      accessKeyId: 'AKIAEXAMPLE',
      roleArn: 'arn:aws:iam::123:role/monitoring',
      externalId: 'ext-id',
      encryptedSecretKey: 'enc-secret',
    });

    expect(e.name).toBe('aws-prod');
    expect(e.credentialType).toBe('access_key');
    expect(e.region).toBe('us-east-1');
    expect(e.roleArn).toBe('arn:aws:iam::123:role/monitoring');
    expect(e.encryptedSecretKey).toBe('enc-secret');
  });
});
