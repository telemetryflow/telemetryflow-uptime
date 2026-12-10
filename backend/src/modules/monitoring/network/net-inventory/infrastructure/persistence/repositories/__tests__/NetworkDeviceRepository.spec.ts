import { NetworkDeviceRepository } from '../NetworkDeviceRepository';
import { DeviceMapper } from '../../mappers/DeviceMapper';
import { NetworkDevice } from '../../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../../domain/value-objects/CollectionConfig';
import { InstanceStatusEnum } from '../../../../domain/value-objects/InstanceStatus';

// ── TypeORM mock helpers ──────────────────────────────────────────────────────

/**
 * Builds a minimal mock SelectQueryBuilder that chains methods and returns
 * configurable results from getManyAndCount() / getRawMany().
 */
function makeQb(manyAndCount: [any[], number] = [[], 0], rawMany: any[] = []) {
  const qb: any = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue(manyAndCount),
    getRawMany: jest.fn().mockResolvedValue(rawMany),
  };
  return qb;
}

/**
 * Builds a minimal TypeORM Repository mock.
 */
function makeTypeOrmRepo(overrides: Partial<any> = {}) {
  const qb = makeQb();
  return {
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    softDelete: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    _qb: qb,       // expose for assertions
    ...overrides,
  };
}

/**
 * Creates a minimal NetworkDeviceEntity-shaped plain object.
 */
function makeEntity(overrides: Record<string, unknown> = {}) {
  return {
    id: 'entity-id-1',
    name: 'router-01',
    displayName: undefined,
    type: 'router',
    vendor: 'Cisco',
    model: undefined,
    firmwareVersion: undefined,
    serialNumber: undefined,
    ipAddress: '10.0.0.1',
    managementIp: undefined,
    hostname: undefined,
    connectionProtocol: 'snmp-v2c',
    port: undefined,
    location: undefined,
    site: undefined,
    rack: undefined,
    environment: undefined,
    provider: 'on-premise',
    region: undefined,
    status: 'unknown',
    connectionConfig: {},
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    lastSeenAt: undefined,
    lastError: undefined,
    errorCount: 0,
    maintenanceUntil: undefined,
    agentId: undefined,
    tags: [],
    rules: [],
    organizationId: 'org-abc',
    workspaceId: undefined,
    tenantId: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: undefined,
    ...overrides,
  };
}

/**
 * Creates a registered NetworkDevice domain object for use as save input.
 */
function makeDomainDevice(): NetworkDevice {
  return NetworkDevice.register({
    id: NetworkDeviceId.generate(),
    name: 'fw-01',
    type: 'firewall',
    vendor: 'Palo Alto',
    ipAddress: '10.1.1.1',
    connectionProtocol: 'api',
    connectionConfig: {},
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: 'org-abc',
  });
}

// ── findById ──────────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.findById()', () => {
  it('returns null when entity is not found', async () => {
    // Arrange
    const ormRepo = makeTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.findById('missing-id', 'org-abc');

    // Assert
    expect(result).toBeNull();
  });

  it('maps entity to domain when found', async () => {
    // Arrange
    const entity = makeEntity();
    const ormRepo = makeTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.findById('entity-id-1', 'org-abc');

    // Assert
    expect(result).toBeInstanceOf(NetworkDevice);
    expect(result!.name).toBe('router-01');
  });

  it('queries with correct id and organizationId', async () => {
    // Arrange
    const findOne = jest.fn().mockResolvedValue(null);
    const repo = new NetworkDeviceRepository(makeTypeOrmRepo({ findOne }) as any);

    // Act
    await repo.findById('target-id', 'org-xyz');

    // Assert
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'target-id', organizationId: 'org-xyz' } }),
    );
  });

  it('requests tags and rules relations', async () => {
    // Arrange
    const findOne = jest.fn().mockResolvedValue(null);
    const repo = new NetworkDeviceRepository(makeTypeOrmRepo({ findOne }) as any);

    // Act
    await repo.findById('id', 'org-abc');

    // Assert
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({ relations: ['tags', 'rules'] }),
    );
  });
});

// ── findByIpAddress ───────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.findByIpAddress()', () => {
  it('returns null when not found', async () => {
    // Arrange
    const repo = new NetworkDeviceRepository(
      makeTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(null) }) as any,
    );

    // Act
    expect(await repo.findByIpAddress('1.2.3.4', 'org-abc')).toBeNull();
  });

  it('returns the domain device when found', async () => {
    // Arrange
    const entity = makeEntity({ ipAddress: '192.168.1.1' });
    const repo = new NetworkDeviceRepository(
      makeTypeOrmRepo({ findOne: jest.fn().mockResolvedValue(entity) }) as any,
    );

    // Act
    const result = await repo.findByIpAddress('192.168.1.1', 'org-abc');

    // Assert
    expect(result).toBeInstanceOf(NetworkDevice);
  });
});

// ── findAll ───────────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.findAll()', () => {
  it('returns empty list when no entities match', async () => {
    // Arrange
    const qb = makeQb([[], 0]);
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.findAll({ organizationId: 'org-abc' });

    // Assert
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('maps each entity to a NetworkDevice domain object', async () => {
    // Arrange
    const entities = [makeEntity({ name: 'r1', ipAddress: '10.0.0.1' }), makeEntity({ id: 'e2', name: 'r2', ipAddress: '10.0.0.2' })];
    const qb = makeQb([entities, 2]);
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.findAll({ organizationId: 'org-abc' });

    // Assert
    expect(result.items).toHaveLength(2);
    result.items.forEach((d) => expect(d).toBeInstanceOf(NetworkDevice));
  });

  it('applies type filter when provided', async () => {
    // Arrange
    const qb = makeQb();
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    await repo.findAll({ organizationId: 'org-abc', type: 'router' });

    // Assert
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('type'),
      expect.objectContaining({ type: 'router' }),
    );
  });

  it('applies search filter when provided', async () => {
    // Arrange
    const qb = makeQb();
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    await repo.findAll({ organizationId: 'org-abc', search: 'core' });

    // Assert
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('ILIKE'),
      expect.objectContaining({ search: '%core%' }),
    );
  });

  it('uses default page=1 limit=20 when not provided', async () => {
    // Arrange
    const qb = makeQb();
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    await repo.findAll({ organizationId: 'org-abc' });

    // Assert
    expect(qb.skip).toHaveBeenCalledWith(0);   // (1-1)*20
    expect(qb.take).toHaveBeenCalledWith(20);
  });

  it('honours explicit page and limit', async () => {
    // Arrange
    const qb = makeQb();
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    await repo.findAll({ organizationId: 'org-abc', page: 3, limit: 10 });

    // Assert
    expect(qb.skip).toHaveBeenCalledWith(20);  // (3-1)*10
    expect(qb.take).toHaveBeenCalledWith(10);
  });
});

// ── save ──────────────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.save()', () => {
  it('calls ormRepo.save with the mapped data', async () => {
    // Arrange
    const ormSave = jest.fn().mockResolvedValue(undefined);
    const ormRepo = makeTypeOrmRepo({ save: ormSave });
    const repo = new NetworkDeviceRepository(ormRepo as any);
    const device = makeDomainDevice();

    // Act
    await repo.save(device);

    // Assert
    expect(ormSave).toHaveBeenCalledTimes(1);
    const arg = ormSave.mock.calls[0][0];
    expect(arg.id).toBe(device.id.value);
    expect(arg.name).toBe('fw-01');
  });

  it('includes serialised tags in the save payload', async () => {
    // Arrange
    const ormSave = jest.fn().mockResolvedValue(undefined);
    const ormRepo = makeTypeOrmRepo({ save: ormSave });
    const repo = new NetworkDeviceRepository(ormRepo as any);
    const device = makeDomainDevice();
    device.replaceTags([{ key: 'env', value: 'staging' }]);

    // Act
    await repo.save(device);

    // Assert
    const arg = ormSave.mock.calls[0][0];
    expect(arg.tags).toHaveLength(1);
    expect(arg.tags[0].key).toBe('env');
  });

  it('includes serialised rules in the save payload', async () => {
    // Arrange
    const ormSave = jest.fn().mockResolvedValue(undefined);
    const ormRepo = makeTypeOrmRepo({ save: ormSave });
    const repo = new NetworkDeviceRepository(ormRepo as any);
    const device = makeDomainDevice();

    // Act
    await repo.save(device);

    // Assert
    const arg = ormSave.mock.calls[0][0];
    expect(Array.isArray(arg.rules)).toBe(true);
  });
});

// ── delete ────────────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.delete()', () => {
  it('calls ormRepo.softDelete with id and organizationId', async () => {
    // Arrange
    const softDelete = jest.fn().mockResolvedValue(undefined);
    const ormRepo = makeTypeOrmRepo({ softDelete });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    await repo.delete('dev-id', 'org-abc');

    // Assert
    expect(softDelete).toHaveBeenCalledWith({ id: 'dev-id', organizationId: 'org-abc' });
  });
});

// ── countByStatus ─────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.countByStatus()', () => {
  it('returns a status → count map from raw query rows', async () => {
    // Arrange
    const rawRows = [
      { status: 'online', count: '5' },
      { status: 'offline', count: '3' },
    ];
    const qb = makeQb(undefined, rawRows);
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.countByStatus('org-abc');

    // Assert
    expect(result).toEqual({ online: 5, offline: 3 });
  });

  it('returns an empty object when no rows are returned', async () => {
    // Arrange
    const qb = makeQb(undefined, []);
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.countByStatus('org-abc');

    // Assert
    expect(result).toEqual({});
  });
});

// ── countByType ───────────────────────────────────────────────────────────────

describe('NetworkDeviceRepository.countByType()', () => {
  it('returns a type → count map from raw query rows', async () => {
    // Arrange
    const rawRows = [
      { type: 'router', count: '4' },
      { type: 'switch', count: '10' },
    ];
    const qb = makeQb(undefined, rawRows);
    const ormRepo = makeTypeOrmRepo({ createQueryBuilder: jest.fn().mockReturnValue(qb) });
    const repo = new NetworkDeviceRepository(ormRepo as any);

    // Act
    const result = await repo.countByType('org-abc');

    // Assert
    expect(result).toEqual({ router: 4, switch: 10 });
  });
});
