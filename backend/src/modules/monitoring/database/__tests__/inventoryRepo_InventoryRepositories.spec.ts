/**
 * db-inventory Infrastructure Repositories — Unit Tests
 *
 * Covers:
 *  - DatabaseInstanceRepository: findById/findAll filter branches,
 *    findByOrganization/findByType/findByHostPortDbType/save/softDelete,
 *    countByType/Status/Provider, findStaleInstances, findExpiredMaintenance
 *  - MonitoringRuleRepository: findById/findByInstance/findEnabledByOrganization/
 *    findAll pagination/save/softDelete
 *  - InstanceTagRepository: findByInstance/save/deleteByInstanceAndKey/
 *    replaceAllForInstance transaction path
 *
 * Also covers InstanceMapper and RuleMapper conversions.
 * TypeORM Repository is mocked so no DB is required.
 */
import { DatabaseInstanceRepository } from '../db-inventory/infrastructure/persistence/repositories/DatabaseInstance.repository';
import { MonitoringRuleRepository } from '../db-inventory/infrastructure/persistence/repositories/MonitoringRule.repository';
import { InstanceTagRepository } from '../db-inventory/infrastructure/persistence/repositories/InstanceTag.repository';
import { InstanceMapper } from '../db-inventory/infrastructure/persistence/mappers/InstanceMapper';
import { RuleMapper } from '../db-inventory/infrastructure/persistence/mappers/RuleMapper';
import { InstanceFilter, InstancePagination, InstanceListResult } from '../db-inventory/domain/repositories/IDatabaseInstanceRepository';
import { RulePagination } from '../db-inventory/domain/repositories/IMonitoringRuleRepository';
import { DatabaseInstance } from '../db-inventory/domain/aggregates/DatabaseInstance';
import { MonitoringRule } from '../db-inventory/domain/entities/MonitoringRule';
import { InstanceTag } from '../db-inventory/domain/entities/InstanceTag';
import { DatabaseInstanceId } from '../db-inventory/domain/value-objects/DatabaseInstanceId';
import { DatabaseInstanceEntity } from '../db-inventory/infrastructure/persistence/entities/DatabaseInstance.entity';
import { DatabaseMonitoringRuleEntity } from '../db-inventory/infrastructure/persistence/entities/DatabaseMonitoringRule.entity';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

// ---------------------------------------------------------------------------
// QueryBuilder chain stub
// ---------------------------------------------------------------------------

function makeQueryBuilder(getManyResult: any[] = [], countResult: any = null) {
  const qb: any = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([getManyResult, getManyResult.length]),
    getMany: jest.fn().mockResolvedValue(getManyResult),
    getOne: jest.fn().mockResolvedValue(getManyResult[0] ?? null),
    getRawMany: jest.fn().mockResolvedValue(countResult ?? []),
  };
  return qb;
}

// ---------------------------------------------------------------------------
// Sample entities
// ---------------------------------------------------------------------------

const sampleInstanceEntity = (overrides: Partial<DatabaseInstanceEntity> = {}): DatabaseInstanceEntity =>
  ({
    id: 'inst-001',
    name: 'prod-pg',
    displayName: 'Production PostgreSQL',
    type: 'postgresql',
    host: 'db.example.com',
    port: 5432,
    databaseName: 'appdb',
    version: '16.2',
    provider: 'self-hosted',
    region: 'us-east-1',
    environment: 'production',
    status: 'online',
    connectionConfig: { ssl: true },
    collectionConfig: {
      collectionIntervalSeconds: 30,
      queryAnalyticsEnabled: true,
      schemaMonitoringEnabled: false,
      includeDatabases: [],
      excludeDatabases: [],
      typeSpecificToggles: {},
    },
    metadata: { cpu: 4 },
    lastSeenAt: new Date(),
    lastError: null,
    errorCount: 0,
    maintenanceUntil: null,
    agentId: 'agent-1',
    organizationId: ORG_ID,
    workspaceId: 'ws-1',
    tenantId: 'ten-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tags: [],
    rules: [],
    ...overrides,
  }) as DatabaseInstanceEntity;

const sampleRuleEntity = (overrides: Partial<DatabaseMonitoringRuleEntity> = {}): DatabaseMonitoringRuleEntity =>
  ({
    id: 'rule-001',
    instanceId: 'inst-001',
    metricName: 'cpu_usage',
    operator: 'gt',
    threshold: 80,
    durationSeconds: 300,
    severity: 'warning',
    enabled: true,
    notificationChannelIds: [],
    cooldownSeconds: 600,
    description: 'High CPU',
    lastTriggeredAt: null,
    organizationId: ORG_ID,
    workspaceId: 'ws-1',
    tenantId: 'ten-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  }) as DatabaseMonitoringRuleEntity;

// ---------------------------------------------------------------------------
// DatabaseInstanceRepository
// ---------------------------------------------------------------------------

describe('DatabaseInstanceRepository', () => {
  let service: DatabaseInstanceRepository;
  let repo: any;
  let qb: any;

  beforeEach(() => {
    qb = makeQueryBuilder();
    repo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new DatabaseInstanceRepository(repo);
  });

  describe('findById', () => {
    it('returns null when entity not found', async () => {
      repo.findOne.mockResolvedValue(null);
      const result = await service.findById(DatabaseInstanceId.create('missing'));
      expect(result).toBeNull();
    });

    it('maps found entity to domain aggregate', async () => {
      const entity = sampleInstanceEntity();
      repo.findOne.mockResolvedValue(entity);

      const result = await service.findById(DatabaseInstanceId.create('inst-001'));

      expect(repo.findOne).toHaveBeenCalledWith({
        where: { id: 'inst-001' },
        relations: ['tags', 'rules'],
      });
      expect(result).toBeInstanceOf(DatabaseInstance);
      expect(result?.id.value).toBe('inst-001');
      expect(result?.host).toBe('db.example.com');
    });
  });

  describe('findAll', () => {
    it('returns paginated result with default sort by name ASC', async () => {
      const entities = [sampleInstanceEntity()];
      qb.getManyAndCount.mockResolvedValue([entities, 1]);

      const result = await service.findAll(ORG_ID, {}, { page: 1, limit: 20 });

      expect(qb.where).toHaveBeenCalledWith('i.organization_id = :organizationId', { organizationId: ORG_ID });
      expect(qb.andWhere).toHaveBeenCalledWith('i.deleted_at IS NULL');
      expect(qb.orderBy).toHaveBeenCalledWith('i.name', 'ASC');
      expect(qb.skip).toHaveBeenCalledWith(0);
      expect(qb.take).toHaveBeenCalledWith(20);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
      expect(result.instances).toHaveLength(1);
    });

    it('applies type/provider/status filters', async () => {
      await service.findAll(ORG_ID, {
        type: ['postgresql', 'mysql'],
        provider: ['self-hosted'],
        status: ['online'],
      }, {} as InstancePagination);

      expect(qb.andWhere).toHaveBeenCalledWith('i.type IN (:...types)', { types: ['postgresql', 'mysql'] });
      expect(qb.andWhere).toHaveBeenCalledWith('i.provider IN (:...providers)', { providers: ['self-hosted'] });
      expect(qb.andWhere).toHaveBeenCalledWith('i.status IN (:...statuses)', { statuses: ['online'] });
    });

    it('applies environment filter', async () => {
      await service.findAll(ORG_ID, { environment: 'production' }, {} as InstancePagination);
      expect(qb.andWhere).toHaveBeenCalledWith('i.environment = :environment', { environment: 'production' });
    });

    it('applies search ILIKE filter', async () => {
      await service.findAll(ORG_ID, { search: 'prod' }, {} as InstancePagination);
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(i.name ILIKE :search OR i.display_name ILIKE :search OR i.host ILIKE :search)',
        { search: '%prod%' },
      );
    });

    it('applies tag inner-join filters', async () => {
      await service.findAll(ORG_ID, { tags: { env: 'prod', team: 'api' } }, {} as InstancePagination);

      expect(qb.innerJoin).toHaveBeenCalledTimes(2);
      expect(qb.innerJoin).toHaveBeenCalledWith(
        'database_instance_tags',
        'tag_0',
        'tag_0.instance_id = i.id AND tag_0.key = :key_0 AND tag_0.value = :val_0',
        { key_0: 'env', val_0: 'prod' },
      );
      expect(qb.innerJoin).toHaveBeenCalledWith(
        'database_instance_tags',
        'tag_1',
        'tag_1.instance_id = i.id AND tag_1.key = :key_1 AND tag_1.value = :val_1',
        { key_1: 'team', val_1: 'api' },
      );
    });

    it('falls back to name sort for unknown sortBy', async () => {
      await service.findAll(ORG_ID, {}, { sortBy: 'unknown', sortDir: 'DESC' } as InstancePagination);
      expect(qb.orderBy).toHaveBeenCalledWith('i.name', 'DESC');
    });

    it('honors known sort fields', async () => {
      await service.findAll(ORG_ID, {}, { sortBy: 'status', sortDir: 'DESC' } as InstancePagination);
      expect(qb.orderBy).toHaveBeenCalledWith('i.status', 'DESC');
    });

    it('computes totalPages via Math.ceil', async () => {
      qb.getManyAndCount.mockResolvedValue([[], 45]);
      const result = await service.findAll(ORG_ID, {}, { page: 1, limit: 20 });
      expect(result.totalPages).toBe(3);
    });
  });

  describe('findByOrganization', () => {
    it('returns all instances for org with tags/rules loaded', async () => {
      repo.find.mockResolvedValue([sampleInstanceEntity()]);
      const result = await service.findByOrganization(ORG_ID);
      expect(repo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID },
        relations: ['tags', 'rules'],
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findByType', () => {
    it('queries by organizationId and types via query builder', async () => {
      qb.getMany.mockResolvedValue([sampleInstanceEntity()]);
      const result = await service.findByType(ORG_ID, ['postgresql']);

      expect(qb.where).toHaveBeenCalledWith('i.organization_id = :organizationId', { organizationId: ORG_ID });
      expect(qb.andWhere).toHaveBeenCalledWith('i.type IN (:...types)', { types: ['postgresql'] });
      expect(result).toHaveLength(1);
    });
  });

  describe('findByHostPortDbType', () => {
    it('returns null when no match', async () => {
      qb.getOne.mockResolvedValue(null);
      const result = await service.findByHostPortDbType(ORG_ID, 'h', 5432, 'db', 'postgresql');
      expect(result).toBeNull();
    });

    it('queries with all five predicates and maps to domain', async () => {
      const entity = sampleInstanceEntity();
      qb.getOne.mockResolvedValue(entity);

      const result = await service.findByHostPortDbType(ORG_ID, 'db.example.com', 5432, 'appdb', 'postgresql');

      expect(qb.where).toHaveBeenCalledWith('i.organization_id = :organizationId', { organizationId: ORG_ID });
      expect(qb.andWhere).toHaveBeenCalledWith('i.host = :host', { host: 'db.example.com' });
      expect(qb.andWhere).toHaveBeenCalledWith('i.port = :port', { port: 5432 });
      expect(qb.andWhere).toHaveBeenCalledWith('i.database_name = :databaseName', { databaseName: 'appdb' });
      expect(qb.andWhere).toHaveBeenCalledWith('i.type = :type', { type: 'postgresql' });
      expect(qb.andWhere).toHaveBeenCalledWith('i.deleted_at IS NULL');
      expect(result?.host).toBe('db.example.com');
    });
  });

  describe('save', () => {
    it('maps domain to entity and saves it', async () => {
      const instance = InstanceMapper.toDomain(sampleInstanceEntity());
      await service.save(instance);
      expect(repo.save).toHaveBeenCalledTimes(1);
      const saved = repo.save.mock.calls[0][0];
      expect(saved.id).toBe('inst-001');
      expect(saved.host).toBe('db.example.com');
    });
  });

  describe('softDelete', () => {
    it('performs hard delete by id value', async () => {
      await service.softDelete(DatabaseInstanceId.create('inst-001'));
      expect(repo.delete).toHaveBeenCalledWith('inst-001');
    });
  });

  describe('countByType', () => {
    it('groups by type and returns counts keyed by type name', async () => {
      qb.getRawMany.mockResolvedValue([
        { type: 'postgresql', count: '3' },
        { type: 'mysql', count: '2' },
      ]);
      const result = await service.countByType(ORG_ID);

      expect(qb.select).toHaveBeenCalledWith('i.type', 'type');
      expect(qb.addSelect).toHaveBeenCalledWith('COUNT(*)', 'count');
      expect(qb.groupBy).toHaveBeenCalledWith('i.type');
      expect(result).toEqual({ postgresql: 3, mysql: 2 });
    });
  });

  describe('countByStatus', () => {
    it('groups by status with numeric coercion', async () => {
      qb.getRawMany.mockResolvedValue([{ status: 'online', count: '5' }]);
      const result = await service.countByStatus(ORG_ID);
      expect(result).toEqual({ online: 5 });
    });
  });

  describe('countByProvider', () => {
    it('groups by provider with numeric coercion', async () => {
      qb.getRawMany.mockResolvedValue([{ provider: 'self-hosted', count: '10' }]);
      const result = await service.countByProvider(ORG_ID);
      expect(result).toEqual({ 'self-hosted': 10 });
    });
  });

  describe('findStaleInstances', () => {
    it('queries non-offline instances with last_seen_at < threshold', async () => {
      qb.getMany.mockResolvedValue([sampleInstanceEntity()]);
      const threshold = new Date();
      const result = await service.findStaleInstances(threshold);

      expect(qb.where).toHaveBeenCalledWith('i.status NOT IN (:...exclude)', {
        exclude: ['offline', 'maintenance', 'unknown'],
      });
      expect(qb.andWhere).toHaveBeenCalledWith('i.last_seen_at < :threshold', { threshold });
      expect(qb.andWhere).toHaveBeenCalledWith('i.deleted_at IS NULL');
      expect(result).toHaveLength(1);
    });
  });

  describe('findExpiredMaintenance', () => {
    it('queries maintenance instances with expired maintenance_until', async () => {
      qb.getMany.mockResolvedValue([]);
      await service.findExpiredMaintenance();

      expect(qb.where).toHaveBeenCalledWith('i.status = :status', { status: 'maintenance' });
      expect(qb.andWhere).toHaveBeenCalledWith('i.maintenance_until IS NOT NULL');
      expect(qb.andWhere).toHaveBeenCalledWith('i.maintenance_until < NOW()');
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById(DatabaseInstanceId.create('x'))).rejects.toThrow('conn lost');
    });

    it('propagates save errors', async () => {
      repo.save.mockRejectedValue(new Error('unique violation'));
      const instance = InstanceMapper.toDomain(sampleInstanceEntity());
      await expect(service.save(instance)).rejects.toThrow('unique violation');
    });
  });
});

// ---------------------------------------------------------------------------
// MonitoringRuleRepository
// ---------------------------------------------------------------------------

describe('MonitoringRuleRepository', () => {
  let service: MonitoringRuleRepository;
  let repo: any;
  let qb: any;

  beforeEach(() => {
    qb = makeQueryBuilder();
    repo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    service = new MonitoringRuleRepository(repo);
  });

  describe('findById', () => {
    it('returns null when not found', async () => {
      expect(await service.findById('missing')).toBeNull();
    });

    it('maps entity to MonitoringRule domain', async () => {
      repo.findOne.mockResolvedValue(sampleRuleEntity());
      const result = await service.findById('rule-001');

      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'rule-001' } });
      expect(result).toBeInstanceOf(MonitoringRule);
      expect(result?.metricName).toBe('cpu_usage');
      expect(result?.threshold).toBe(80);
    });
  });

  describe('findByInstance', () => {
    it('returns rules scoped to instanceId', async () => {
      repo.find.mockResolvedValue([sampleRuleEntity()]);
      const result = await service.findByInstance('inst-001');

      expect(repo.find).toHaveBeenCalledWith({ where: { instanceId: 'inst-001' } });
      expect(result).toHaveLength(1);
    });
  });

  describe('findEnabledByOrganization', () => {
    it('filters by organizationId and enabled=true', async () => {
      repo.find.mockResolvedValue([sampleRuleEntity()]);
      const result = await service.findEnabledByOrganization(ORG_ID);

      expect(repo.find).toHaveBeenCalledWith({ where: { organizationId: ORG_ID, enabled: true } });
      expect(result).toHaveLength(1);
    });
  });

  describe('findAll', () => {
    it('paginates rules for an org ordered by createdAt DESC', async () => {
      qb.getManyAndCount.mockResolvedValue([[sampleRuleEntity()], 1]);

      const result = await service.findAll(ORG_ID, { page: 1, limit: 10 });

      expect(qb.where).toHaveBeenCalledWith('r.organization_id = :organizationId', { organizationId: ORG_ID });
      expect(qb.andWhere).toHaveBeenCalledWith('r.deleted_at IS NULL');
      expect(qb.orderBy).toHaveBeenCalledWith('r.created_at', 'DESC');
      expect(qb.skip).toHaveBeenCalledWith(0);
      expect(qb.take).toHaveBeenCalledWith(10);
      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    it('applies instanceId filter when provided', async () => {
      await service.findAll(ORG_ID, {} as RulePagination, 'inst-001');
      expect(qb.andWhere).toHaveBeenCalledWith('r.instance_id = :instanceId', { instanceId: 'inst-001' });
    });

    it('uses defaults when page/limit undefined', async () => {
      await service.findAll(ORG_ID, {} as RulePagination);
      expect(qb.skip).toHaveBeenCalledWith(0);
      expect(qb.take).toHaveBeenCalledWith(20);
    });
  });

  describe('save', () => {
    it('persists rule entity', async () => {
      const rule = RuleMapper.toDomain(sampleRuleEntity());
      await service.save(rule);

      expect(repo.save).toHaveBeenCalledTimes(1);
      const saved = repo.save.mock.calls[0][0];
      expect(saved.id).toBe('rule-001');
      expect(saved.metricName).toBe('cpu_usage');
    });
  });

  describe('softDelete', () => {
    it('hard-deletes by id', async () => {
      await service.softDelete('rule-001');
      expect(repo.delete).toHaveBeenCalledWith('rule-001');
    });
  });

  describe('error paths', () => {
    it('propagates findOne errors', async () => {
      repo.findOne.mockRejectedValue(new Error('conn lost'));
      await expect(service.findById('x')).rejects.toThrow('conn lost');
    });

    it('propagates delete errors', async () => {
      repo.delete.mockRejectedValue(new Error('locked'));
      await expect(service.softDelete('x')).rejects.toThrow('locked');
    });
  });
});

// ---------------------------------------------------------------------------
// InstanceTagRepository
// ---------------------------------------------------------------------------

describe('InstanceTagRepository', () => {
  let service: InstanceTagRepository;
  let repo: any;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      manager: {
        transaction: jest.fn(async (cb: (em: any) => Promise<void>) => {
          const em = {
            delete: jest.fn().mockResolvedValue(undefined),
            save: jest.fn().mockResolvedValue(undefined),
          };
          await cb(em);
          return em;
        }),
      },
    };
    service = new InstanceTagRepository(repo);
  });

  describe('findByInstance', () => {
    it('maps entities to InstanceTag domain', async () => {
      repo.find.mockResolvedValue([
        { id: 't1', instanceId: 'inst-1', key: 'env', value: 'prod' },
      ]);

      const result = await service.findByInstance('inst-1');

      expect(repo.find).toHaveBeenCalledWith({ where: { instanceId: 'inst-1' } });
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(InstanceTag);
      expect(result[0].key).toBe('env');
    });
  });

  describe('save', () => {
    it('builds and saves the entity', async () => {
      const tag = InstanceTag.create({ id: 't1', instanceId: 'inst-1', key: 'env', value: 'prod' });
      await service.save(tag);

      expect(repo.save).toHaveBeenCalledTimes(1);
      const saved = repo.save.mock.calls[0][0];
      expect(saved.id).toBe('t1');
      expect(saved.key).toBe('env');
    });
  });

  describe('deleteByInstanceAndKey', () => {
    it('deletes by composite predicate', async () => {
      await service.deleteByInstanceAndKey('inst-1', 'env');
      expect(repo.delete).toHaveBeenCalledWith({ instanceId: 'inst-1', key: 'env' });
    });
  });

  describe('replaceAllForInstance', () => {
    it('transactionally deletes then re-inserts tags', async () => {
      const tags = [
        { key: 'env', value: 'prod' },
        { key: 'team', value: 'api' },
      ];

      await service.replaceAllForInstance('inst-1', tags);

      expect(repo.manager.transaction).toHaveBeenCalledTimes(1);
      // Within transaction: delete + save called
      const em = await repo.manager.transaction.mock.results[0].value;
      expect(em.delete).toHaveBeenCalledWith(expect.anything(), { instanceId: 'inst-1' });
      expect(em.save).toHaveBeenCalledTimes(1);
      const savedEntities = em.save.mock.calls[0][1];
      expect(savedEntities).toHaveLength(2);
      expect(savedEntities[0].key).toBe('env');
      expect(savedEntities[1].key).toBe('team');
    });

    it('skips save when tags array is empty', async () => {
      await service.replaceAllForInstance('inst-1', []);

      const em = await repo.manager.transaction.mock.results[0].value;
      expect(em.delete).toHaveBeenCalled();
      expect(em.save).not.toHaveBeenCalled();
    });
  });

  describe('error paths', () => {
    it('propagates find errors', async () => {
      repo.find.mockRejectedValue(new Error('conn lost'));
      await expect(service.findByInstance('inst-1')).rejects.toThrow('conn lost');
    });

    it('propagates transaction errors', async () => {
      repo.manager.transaction.mockRejectedValue(new Error('deadlock'));
      await expect(service.replaceAllForInstance('inst-1', [{ key: 'k', value: 'v' }]))
        .rejects.toThrow('deadlock');
    });
  });
});

// ---------------------------------------------------------------------------
// InstanceMapper conversions
// ---------------------------------------------------------------------------

describe('InstanceMapper', () => {
  describe('toDomain', () => {
    it('reconstitutes a DatabaseInstance aggregate from entity', () => {
      const entity = sampleInstanceEntity({
        tags: [{ id: 't1', instanceId: 'inst-001', key: 'env', value: 'prod' } as any],
        rules: [sampleRuleEntity({ instanceId: 'inst-001' })],
      });

      const domain = InstanceMapper.toDomain(entity);

      expect(domain).toBeInstanceOf(DatabaseInstance);
      expect(domain.id.value).toBe('inst-001');
      expect(domain.host).toBe('db.example.com');
      expect(domain.tags).toHaveLength(1);
      expect(domain.tags[0].key).toBe('env');
      expect(domain.rules).toHaveLength(1);
      expect(domain.rules[0].metricName).toBe('cpu_usage');
    });

    it('applies collectionConfig defaults when missing', () => {
      const entity = sampleInstanceEntity({ collectionConfig: null as any });
      const domain = InstanceMapper.toDomain(entity);

      expect(domain.collectionConfig.collectionIntervalSeconds).toBe(30);
      expect(domain.collectionConfig.queryAnalyticsEnabled).toBe(false);
      expect(domain.collectionConfig.schemaMonitoringEnabled).toBe(false);
      expect(domain.collectionConfig.includeDatabases).toEqual([]);
      expect(domain.collectionConfig.excludeDatabases).toEqual([]);
      expect(domain.collectionConfig.typeSpecificToggles).toEqual({});
    });
  });

  describe('toEntity', () => {
    it('round-trips domain back to entity with tag entities attached', () => {
      const original = sampleInstanceEntity({
        tags: [{ id: 't1', instanceId: 'inst-001', key: 'env', value: 'prod' } as any],
      });
      const domain = InstanceMapper.toDomain(original);
      const entity = InstanceMapper.toEntity(domain);

      expect(entity.id).toBe('inst-001');
      expect(entity.host).toBe('db.example.com');
      expect(entity.tags).toHaveLength(1);
      expect(entity.tags[0].key).toBe('env');
      expect(entity.tags[0].instanceId).toBe('inst-001');
    });
  });
});
