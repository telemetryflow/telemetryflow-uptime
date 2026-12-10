import { NotFoundException } from '@nestjs/common';
import { DeregisterDeviceHandler } from '../DeregisterDevice.handler';
import { DeregisterDeviceCommand } from '../../commands/DeregisterDevice.command';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeDevice(idValue = 'device-id-1'): NetworkDevice {
  return NetworkDevice.register({
    id: NetworkDeviceId.from(idValue),
    name: 'switch-01',
    type: 'switch',
    vendor: 'Arista',
    ipAddress: '192.168.0.1',
    connectionProtocol: 'snmp-v2c',
    connectionConfig: {},
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: 'org-abc',
  });
}

function makeRepo(device: NetworkDevice | null): INetworkDeviceRepository {
  return {
    findById: jest.fn().mockResolvedValue(device),
    findAll: jest.fn(),
    findByIpAddress: jest.fn(),
    save: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
    countByStatus: jest.fn(),
    countByType: jest.fn(),
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('DeregisterDeviceHandler', () => {
  describe('execute() — success', () => {
    it('calls repo.delete with the correct id and orgId', async () => {
      // Arrange
      const device = makeDevice('device-id-1');
      const repo = makeRepo(device);
      const handler = new DeregisterDeviceHandler(repo);
      const cmd = new DeregisterDeviceCommand('device-id-1', 'org-abc');

      // Act
      await handler.execute(cmd);

      // Assert
      expect(repo.delete).toHaveBeenCalledWith('device-id-1', 'org-abc');
    });

    it('looks up the device before deleting', async () => {
      // Arrange
      const device = makeDevice('device-id-2');
      const repo = makeRepo(device);
      const handler = new DeregisterDeviceHandler(repo);

      // Act
      await handler.execute(new DeregisterDeviceCommand('device-id-2', 'org-abc'));

      // Assert
      expect(repo.findById).toHaveBeenCalledWith('device-id-2', 'org-abc');
    });

    it('returns void (undefined) on success', async () => {
      // Arrange
      const device = makeDevice();
      const repo = makeRepo(device);
      const handler = new DeregisterDeviceHandler(repo);

      // Act
      const result = await handler.execute(new DeregisterDeviceCommand('device-id-1', 'org-abc'));

      // Assert
      expect(result).toBeUndefined();
    });
  });

  describe('execute() — not found', () => {
    it('throws NotFoundException when device does not exist', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new DeregisterDeviceHandler(repo);

      // Act & Assert
      await expect(
        handler.execute(new DeregisterDeviceCommand('ghost-id', 'org-abc')),
      ).rejects.toThrow(NotFoundException);
    });

    it('does not call repo.delete when device is missing', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new DeregisterDeviceHandler(repo);

      // Act
      await expect(
        handler.execute(new DeregisterDeviceCommand('ghost-id', 'org-abc')),
      ).rejects.toThrow();

      // Assert
      expect(repo.delete).not.toHaveBeenCalled();
    });
  });
});
