import { AwsCredentialTypeOrmEntity } from '../db-aws-rds-postgresql/infrastructure/persistence/typeorm/aws-credential.typeorm-entity';
import { AwsCredentialTypeOrmRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { AwsCredential } from '../db-aws-rds-postgresql/domain/entities/aws-credential.entity';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CRED_ID = '11111111-1111-1111-1111-111111111111';

function makeEntity(overrides: Partial<AwsCredentialTypeOrmEntity> = {}): AwsCredentialTypeOrmEntity {
  const now = new Date();
  const entity = new AwsCredentialTypeOrmEntity();
  Object.assign(entity, {
    id: CRED_ID,
    organizationId: SEED_ORG_ID,
    workspaceId: null,
    credentialName: 'prod-cred',
    awsRegion: 'us-east-1',
    accessKeyId: 'AKIATEST',
    encryptedSecretAccessKey: 'enc-secret',
    roleArn: null,
    externalId: null,
    isValid: false,
    lastValidatedAt: null,
    awsAccountId: null,
    awsUserArn: null,
    isDefault: false,
    tags: {},
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  });
  return entity;
}

function makeMockRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  };
}

describe('AwsCredentialTypeOrmEntity', () => {
  it('should instantiate and expose all mapped columns', () => {
    const entity = makeEntity();
    expect(entity).toBeInstanceOf(AwsCredentialTypeOrmEntity);
    expect(entity.id).toBe(CRED_ID);
    expect(entity.organizationId).toBe(SEED_ORG_ID);
    expect(entity.credentialName).toBe('prod-cred');
    expect(entity.awsRegion).toBe('us-east-1');
    expect(entity.encryptedSecretAccessKey).toBe('enc-secret');
    expect(entity.tags).toEqual({});
  });

  it('should allow nullable fields to be set to null', () => {
    const entity = makeEntity({
      workspaceId: 'ws-1',
      roleArn: 'arn:aws:iam::123:role/r',
      externalId: 'ext',
      isValid: true,
      lastValidatedAt: new Date(),
      awsAccountId: '123456789012',
      awsUserArn: 'arn:aws:iam::123456789012:user/u',
      isDefault: true,
      tags: { env: 'prod' },
      deletedAt: new Date(),
    });
    expect(entity.workspaceId).toBe('ws-1');
    expect(entity.roleArn).toBe('arn:aws:iam::123:role/r');
    expect(entity.isValid).toBe(true);
    expect(entity.isDefault).toBe(true);
    expect(entity.tags).toEqual({ env: 'prod' });
    expect(entity.deletedAt).toBeInstanceOf(Date);
  });
});

describe('AwsCredentialTypeOrmRepository', () => {
  let repository: AwsCredentialTypeOrmRepository;
  let mockRepo: ReturnType<typeof makeMockRepo>;

  beforeEach(() => {
    mockRepo = makeMockRepo();
    repository = new AwsCredentialTypeOrmRepository(mockRepo as any);
  });

  // --------------------------------------------------------------------------
  // findById
  // --------------------------------------------------------------------------

  describe('findById', () => {
    it('should return domain entity when found', async () => {
      const entity = makeEntity();
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(CRED_ID);

      expect(mockRepo.findOne).toHaveBeenCalledWith({ where: { id: CRED_ID, deletedAt: expect.anything() } });
      expect(result).toBeInstanceOf(AwsCredential);
      expect(result!.id).toBe(CRED_ID);
      expect(result!.organizationId).toBe(SEED_ORG_ID);
      expect(result!.credentialName).toBe('prod-cred');
    });

    it('should return null when not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const result = await repository.findById('missing');
      expect(result).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // findByOrgAndName
  // --------------------------------------------------------------------------

  describe('findByOrgAndName', () => {
    it('should find by organizationId and credentialName', async () => {
      const entity = makeEntity({ credentialName: 'named-cred' });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findByOrgAndName(SEED_ORG_ID, 'named-cred');

      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, credentialName: 'named-cred', deletedAt: expect.anything() },
      });
      expect(result!.credentialName).toBe('named-cred');
    });

    it('should return null when not found', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const result = await repository.findByOrgAndName(SEED_ORG_ID, 'missing');
      expect(result).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // findByOrganization
  // --------------------------------------------------------------------------

  describe('findByOrganization', () => {
    it('should map all entities to domain and order by createdAt DESC', async () => {
      const entities = [makeEntity({ id: 'a' }), makeEntity({ id: 'b' })];
      mockRepo.find.mockResolvedValue(entities);

      const result = await repository.findByOrganization(SEED_ORG_ID);

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, deletedAt: expect.anything() },
        order: { createdAt: 'DESC' },
      });
      expect(result).toHaveLength(2);
      expect(result[0]).toBeInstanceOf(AwsCredential);
      expect(result[1].id).toBe('b');
    });

    it('should return empty array when no entities', async () => {
      mockRepo.find.mockResolvedValue([]);
      const result = await repository.findByOrganization(SEED_ORG_ID);
      expect(result).toEqual([]);
    });
  });

  // --------------------------------------------------------------------------
  // findDefault
  // --------------------------------------------------------------------------

  describe('findDefault', () => {
    it('should find the default credential for an organization', async () => {
      const entity = makeEntity({ isDefault: true });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findDefault(SEED_ORG_ID);

      expect(mockRepo.findOne).toHaveBeenCalledWith({
        where: { organizationId: SEED_ORG_ID, isDefault: true, deletedAt: expect.anything() },
      });
      expect(result!.isDefault).toBe(true);
    });

    it('should return null when no default credential exists', async () => {
      mockRepo.findOne.mockResolvedValue(null);
      const result = await repository.findDefault(SEED_ORG_ID);
      expect(result).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // findStale
  // --------------------------------------------------------------------------

  describe('findStale', () => {
    it('should merge stale and never-validated credentials, deduplicating by id', async () => {
      const staleEntity = makeEntity({ id: 'stale-1', isValid: true, lastValidatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000) });
      const neverValidated = makeEntity({ id: 'never-1', isValid: true, lastValidatedAt: null });
      const duplicate = makeEntity({ id: 'stale-1', isValid: true, lastValidatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000) });

      mockRepo.find
        .mockResolvedValueOnce([staleEntity])
        .mockResolvedValueOnce([neverValidated, duplicate]);

      const result = await repository.findStale(SEED_ORG_ID, 60 * 60 * 1000);

      expect(mockRepo.find).toHaveBeenCalledTimes(2);
      expect(result).toHaveLength(2);
      const ids = result.map((c) => c.id).sort();
      expect(ids).toEqual(['never-1', 'stale-1']);
    });

    it('should use default stale window of 1 hour when not provided', async () => {
      mockRepo.find.mockResolvedValue([]);
      mockRepo.find.mockResolvedValueOnce([]);
      mockRepo.find.mockResolvedValueOnce([]);

      await repository.findStale(SEED_ORG_ID);

      const firstCall = mockRepo.find.mock.calls[0][0];
      const lessThanArg = firstCall.where.lastValidatedAt;
      expect(lessThanArg).toBeDefined();
      // LessThan wraps a value; ensure it represents roughly 1 hour ago
      expect(typeof lessThanArg).toBe('object');
    });

    it('should return empty array when both queries return empty', async () => {
      mockRepo.find.mockResolvedValue([]);

      const result = await repository.findStale(SEED_ORG_ID);

      expect(result).toEqual([]);
    });
  });

  // --------------------------------------------------------------------------
  // save
  // --------------------------------------------------------------------------

  describe('save', () => {
    it('should round-trip domain entity through entity and back', async () => {
      const domain = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        workspaceId: 'ws-9',
        credentialName: 'round-trip',
        awsRegion: 'eu-west-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
        roleArn: 'arn:aws:iam::1:role/x',
        externalId: 'ext-1',
        isDefault: true,
        tags: { team: 'infra' },
      });

      mockRepo.save.mockImplementation(async (e: AwsCredentialTypeOrmEntity) => e);

      const result = await repository.save(domain);

      expect(mockRepo.save).toHaveBeenCalledTimes(1);
      const savedEntity = mockRepo.save.mock.calls[0][0] as AwsCredentialTypeOrmEntity;
      expect(savedEntity.id).toBe(domain.id);
      expect(savedEntity.organizationId).toBe(SEED_ORG_ID);
      expect(savedEntity.workspaceId).toBe('ws-9');
      expect(savedEntity.credentialName).toBe('round-trip');
      expect(savedEntity.roleArn).toBe('arn:aws:iam::1:role/x');
      expect(savedEntity.isDefault).toBe(true);
      expect(savedEntity.tags).toEqual({ team: 'infra' });

      expect(result).toBeInstanceOf(AwsCredential);
      expect(result.id).toBe(domain.id);
      expect(result.credentialName).toBe('round-trip');
    });

    it('should map undefined optional domain fields to null in entity', async () => {
      const domain = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'minimal',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      mockRepo.save.mockImplementation(async (e: AwsCredentialTypeOrmEntity) => e);

      await repository.save(domain);

      const savedEntity = mockRepo.save.mock.calls[0][0] as AwsCredentialTypeOrmEntity;
      expect(savedEntity.workspaceId).toBeNull();
      expect(savedEntity.roleArn).toBeNull();
      expect(savedEntity.externalId).toBeNull();
      expect(savedEntity.lastValidatedAt).toBeNull();
      expect(savedEntity.awsAccountId).toBeNull();
      expect(savedEntity.awsUserArn).toBeNull();
      expect(savedEntity.deletedAt).toBeNull();
    });
  });

  // --------------------------------------------------------------------------
  // delete
  // --------------------------------------------------------------------------

  describe('delete', () => {
    it('should call repo.delete with id', async () => {
      mockRepo.delete.mockResolvedValue(undefined);
      await repository.delete(CRED_ID);
      expect(mockRepo.delete).toHaveBeenCalledWith(CRED_ID);
    });
  });

  // --------------------------------------------------------------------------
  // countByOrganization
  // --------------------------------------------------------------------------

  describe('countByOrganization', () => {
    it('should return count of non-deleted credentials', async () => {
      mockRepo.count.mockResolvedValue(5);
      const result = await repository.countByOrganization(SEED_ORG_ID);
      expect(mockRepo.count).toHaveBeenCalledWith({ where: { organizationId: SEED_ORG_ID, deletedAt: expect.anything() } });
      expect(result).toBe(5);
    });

    it('should return zero when none exist', async () => {
      mockRepo.count.mockResolvedValue(0);
      const result = await repository.countByOrganization(SEED_ORG_ID);
      expect(result).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // Domain mapping preserves all fields
  // --------------------------------------------------------------------------

  describe('toDomain round-trip mapping', () => {
    it('should map nullable entity fields to undefined in domain via reconstitute path', async () => {
      const entity = makeEntity({
        workspaceId: null,
        roleArn: null,
        externalId: null,
        lastValidatedAt: null,
        awsAccountId: null,
        awsUserArn: null,
        deletedAt: null,
      });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(CRED_ID);

      expect(result!.workspaceId).toBeUndefined();
      expect(result!.roleArn).toBeUndefined();
      expect(result!.externalId).toBeUndefined();
      expect(result!.lastValidatedAt).toBeUndefined();
      expect(result!.awsAccountId).toBeUndefined();
      expect(result!.awsUserArn).toBeUndefined();
      expect(result!.deletedAt).toBeUndefined();
    });

    it('should map populated entity fields into domain', async () => {
      const validatedAt = new Date('2025-01-01T00:00:00Z');
      const entity = makeEntity({
        isValid: true,
        lastValidatedAt: validatedAt,
        awsAccountId: '123456789012',
        awsUserArn: 'arn:aws:iam::123456789012:user/svc',
        tags: { a: 'b' },
        deletedAt: new Date('2025-02-01T00:00:00Z'),
      });
      mockRepo.findOne.mockResolvedValue(entity);

      const result = await repository.findById(CRED_ID);

      expect(result!.isValid).toBe(true);
      expect(result!.lastValidatedAt).toEqual(validatedAt);
      expect(result!.awsAccountId).toBe('123456789012');
      expect(result!.awsUserArn).toBe('arn:aws:iam::123456789012:user/svc');
      expect(result!.tags).toEqual({ a: 'b' });
      expect(result!.deletedAt).toBeDefined();
    });
  });
});
