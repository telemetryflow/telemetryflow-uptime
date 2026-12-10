import { ConflictException } from '@nestjs/common';
import { RegisterDeviceHandler } from '../RegisterDevice.handler';
import { RegisterDeviceCommand } from '../../commands/RegisterDevice.command';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';

// ── mock repo factory ─────────────────────────────────────────────────────────

function makeRepo(overrides: Partial<INetworkDeviceRepository> = {}): INetworkDeviceRepository {
  return {
    findById: jest.fn().mockResolvedValue(null),
    findAll: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    findByIpAddress: jest.fn().mockResolvedValue(null),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    countByStatus: jest.fn().mockResolvedValue({}),
    countByType: jest.fn().mockResolvedValue({}),
    ...overrides,
  };
}

function makeCommand(overrides: Partial<RegisterDeviceCommand> = {}): RegisterDeviceCommand {
  return new RegisterDeviceCommand(
    overrides.name ?? 'core-router-01',
    overrides.type ?? 'router',
    overrides.vendor ?? 'Cisco',
    overrides.ipAddress ?? '10.0.0.1',
    overrides.connectionProtocol ?? 'snmp-v2c',
    overrides.organizationId ?? 'org-abc',
    overrides.displayName,
    overrides.model,
    overrides.firmwareVersion,
    overrides.serialNumber,
    overrides.managementIp,
    overrides.hostname,
    overrides.port,
    overrides.location,
    overrides.site,
    overrides.rack,
    overrides.environment,
    overrides.provider,
    overrides.region,
    overrides.connectionConfig,
    overrides.collectionConfig,
    overrides.agentId,
    overrides.workspaceId,
    overrides.tenantId,
    overrides.tags,
  );
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('RegisterDeviceHandler', () => {
  describe('execute() — success path', () => {
    it('returns an object with a string id', async () => {
      // Arrange
      const repo = makeRepo();
      const handler = new RegisterDeviceHandler(repo);

      // Act
      const result = await handler.execute(makeCommand());

      // Assert
      expect(result).toHaveProperty('id');
      expect(typeof result.id).toBe('string');
    });

    it('calls repo.save() exactly once with a NetworkDevice', async () => {
      // Arrange
      const repo = makeRepo();
      const handler = new RegisterDeviceHandler(repo);

      // Act
      await handler.execute(makeCommand());

      // Assert
      expect(repo.save).toHaveBeenCalledTimes(1);
      const saved = (repo.save as jest.Mock).mock.calls[0][0];
      expect(saved).toBeInstanceOf(NetworkDevice);
    });

    it('checks for duplicate IP before saving', async () => {
      // Arrange
      const repo = makeRepo({ findByIpAddress: jest.fn().mockResolvedValue(null) });
      const handler = new RegisterDeviceHandler(repo);
      const cmd = makeCommand({ ipAddress: '10.0.0.2' });

      // Act
      await handler.execute(cmd);

      // Assert
      expect(repo.findByIpAddress).toHaveBeenCalledWith('10.0.0.2', 'org-abc');
    });

    it('applies tags via replaceTags when tags are provided', async () => {
      // Arrange
      const repo = makeRepo();
      const handler = new RegisterDeviceHandler(repo);
      const cmd = makeCommand({ tags: [{ key: 'env', value: 'prod' }] });

      // Act
      await handler.execute(cmd);

      // Assert
      const saved: NetworkDevice = (repo.save as jest.Mock).mock.calls[0][0];
      expect(saved.tags).toHaveLength(1);
      expect(saved.tags[0].key).toBe('env');
    });

    it('does not call replaceTags when tags array is absent', async () => {
      // Arrange
      const repo = makeRepo();
      const handler = new RegisterDeviceHandler(repo);

      // Act
      await handler.execute(makeCommand());

      // Assert
      const saved: NetworkDevice = (repo.save as jest.Mock).mock.calls[0][0];
      expect(saved.tags).toHaveLength(0);
    });

    it('defaults provider to "on-premise" when not supplied', async () => {
      // Arrange
      const repo = makeRepo();
      const handler = new RegisterDeviceHandler(repo);

      // Act
      await handler.execute(makeCommand({ provider: undefined }));

      // Assert
      const saved: NetworkDevice = (repo.save as jest.Mock).mock.calls[0][0];
      expect(saved.provider).toBe('on-premise');
    });
  });

  describe('execute() — error path', () => {
    it('throws ConflictException when IP already exists for the org', async () => {
      // Arrange
      const existing = {} as NetworkDevice; // presence is all that matters
      const repo = makeRepo({ findByIpAddress: jest.fn().mockResolvedValue(existing) });
      const handler = new RegisterDeviceHandler(repo);

      // Act & Assert
      await expect(handler.execute(makeCommand({ ipAddress: '10.0.0.1' }))).rejects.toThrow(
        ConflictException,
      );
    });

    it('does not call repo.save when conflict is detected', async () => {
      // Arrange
      const repo = makeRepo({ findByIpAddress: jest.fn().mockResolvedValue({} as any) });
      const handler = new RegisterDeviceHandler(repo);

      // Act
      await expect(handler.execute(makeCommand())).rejects.toThrow();

      // Assert
      expect(repo.save).not.toHaveBeenCalled();
    });
  });
});
