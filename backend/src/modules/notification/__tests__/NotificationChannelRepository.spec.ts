/**
 * Unit tests for NotificationChannelRepository
 *
 * Covers: findById, findByOrganizationId (with/without enabled filter),
 * findByType, create, update, delete.
 * TypeORM Repository is fully mocked — no real DB.
 */

import { NotificationChannelRepository } from '../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../infrastructure/entities/NotificationChannel.entity';
import { ChannelConfigCipher } from '../infrastructure/crypto/ChannelConfigCipher';
import { Repository } from 'typeorm';

// Identity cipher: the repository now encrypts config secrets on write and
// decrypts on read. For these DB-mocked tests we round-trip config unchanged so
// the stored/returned config assertions stay meaningful.
const identityCipher = {
  encryptConfig: jest.fn((config: unknown) => config),
  decryptConfig: jest.fn((config: unknown) => config),
} as unknown as ChannelConfigCipher;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-notification-001';
const CHANNEL_ID = 'chan-abc-001';

function makeChannel(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: CHANNEL_ID,
    organizationId: ORG_ID,
    name: 'Ops Email',
    type: 'email',
    config: { recipients: ['ops@example.com'] },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

// ─── QueryBuilder mock factory ────────────────────────────────────────────────

function buildMockQueryBuilder(rows: NotificationChannelEntity[] = []) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
  };
  return qb;
}

// ─── Repository mock factory ──────────────────────────────────────────────────

type MockRepo = {
  findOne: jest.Mock;
  find: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  createQueryBuilder: jest.Mock;
};

function buildMockRepo(rows: NotificationChannelEntity[] = []): MockRepo {
  const qb = buildMockQueryBuilder(rows);
  return {
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue(rows),
    create: jest.fn((data: Partial<NotificationChannelEntity>) => data as NotificationChannelEntity),
    save: jest.fn().mockResolvedValue(makeChannel()),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: jest.fn().mockReturnValue(qb),
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('NotificationChannelRepository', () => {
  let mockRepo: MockRepo;
  let repo: NotificationChannelRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRepo = buildMockRepo();
    repo = new NotificationChannelRepository(
      mockRepo as unknown as Repository<NotificationChannelEntity>,
      identityCipher,
    );
  });

  // ── findById ──────────────────────────────────────────────────────────────

  describe('findById()', () => {
    it('returns the entity when found', async () => {
      // Arrange
      const channel = makeChannel();
      mockRepo.findOne.mockResolvedValueOnce(channel);

      // Act
      const result = await repo.findById(CHANNEL_ID);

      // Assert
      expect(mockRepo.findOne).toHaveBeenCalledWith({ where: { id: CHANNEL_ID } });
      expect(result).toEqual(channel);
    });

    it('returns null when the channel is not found', async () => {
      // Arrange
      mockRepo.findOne.mockResolvedValueOnce(null);

      // Act
      const result = await repo.findById('non-existent-id');

      // Assert
      expect(result).toBeNull();
    });
  });

  // ── findByOrganizationId ──────────────────────────────────────────────────

  describe('findByOrganizationId()', () => {
    it('queries with organizationId and orders by name without additional filters', async () => {
      // Arrange
      const channels = [makeChannel(), makeChannel({ id: 'chan-002', name: 'Slack #alerts' })];
      const qb = buildMockQueryBuilder(channels);
      mockRepo.createQueryBuilder.mockReturnValue(qb);

      // Act
      const result = await repo.findByOrganizationId(ORG_ID);

      // Assert
      expect(qb.where).toHaveBeenCalledWith('channel.organization_id = :organizationId', { organizationId: ORG_ID });
      expect(qb.andWhere).not.toHaveBeenCalled();
      expect(qb.orderBy).toHaveBeenCalledWith('channel.name', 'ASC');
      expect(result).toHaveLength(2);
    });

    it('adds an enabled filter when options.enabled is provided', async () => {
      // Arrange
      const qb = buildMockQueryBuilder([makeChannel()]);
      mockRepo.createQueryBuilder.mockReturnValue(qb);

      // Act
      await repo.findByOrganizationId(ORG_ID, { enabled: true });

      // Assert
      expect(qb.andWhere).toHaveBeenCalledWith('channel.enabled = :enabled', { enabled: true });
    });

    it('filters for disabled channels when options.enabled is false', async () => {
      // Arrange
      const qb = buildMockQueryBuilder([]);
      mockRepo.createQueryBuilder.mockReturnValue(qb);

      // Act
      await repo.findByOrganizationId(ORG_ID, { enabled: false });

      // Assert
      expect(qb.andWhere).toHaveBeenCalledWith('channel.enabled = :enabled', { enabled: false });
    });
  });

  // ── findByType ────────────────────────────────────────────────────────────

  describe('findByType()', () => {
    it('returns channels filtered by type, ordered by name', async () => {
      // Arrange
      const slackChannels = [makeChannel({ type: 'slack' })];
      mockRepo.find.mockResolvedValueOnce(slackChannels);

      // Act
      const result = await repo.findByType(ORG_ID, 'slack');

      // Assert
      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { organizationId: ORG_ID, type: 'slack' },
        order: { name: 'ASC' },
      });
      expect(result).toEqual(slackChannels);
    });

    it('returns an empty array when no channels match the type', async () => {
      // Arrange
      mockRepo.find.mockResolvedValueOnce([]);

      // Act
      const result = await repo.findByType(ORG_ID, 'pagerduty');

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── create ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('creates and saves a new channel entity, returning the saved entity', async () => {
      // Arrange
      const data: Partial<NotificationChannelEntity> = {
        id: 'new-chan-001',
        organizationId: ORG_ID,
        name: 'Discord #incidents',
        type: 'discord',
        config: { webhookUrl: 'https://discord.com/api/webhooks/...' },
        enabled: true,
        verified: false,
      };
      const saved = makeChannel({ ...data, id: 'new-chan-001', name: 'Discord #incidents' });
      mockRepo.save.mockResolvedValueOnce(saved);

      // Act
      const result = await repo.create(data);

      // Assert
      expect(mockRepo.create).toHaveBeenCalledWith(data);
      expect(mockRepo.save).toHaveBeenCalledTimes(1);
      expect(result).toEqual(saved);
    });
  });

  // ── update ────────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('calls repository.update() with the channel ID and partial data', async () => {
      // Arrange
      const updateData: Partial<NotificationChannelEntity> = { enabled: false };

      // Act
      await repo.update(CHANNEL_ID, updateData);

      // Assert
      expect(mockRepo.update).toHaveBeenCalledWith(CHANNEL_ID, updateData);
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe('delete()', () => {
    it('calls repository.delete() with the channel ID', async () => {
      // Arrange & Act
      await repo.delete(CHANNEL_ID);

      // Assert
      expect(mockRepo.delete).toHaveBeenCalledWith(CHANNEL_ID);
    });
  });
});
