import { NotFoundException } from '@nestjs/common';
import { UpdateDeviceHandler } from '../UpdateDevice.handler';
import { UpdateDeviceCommand } from '../../commands/UpdateDevice.command';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeDevice(idValue?: string): NetworkDevice {
  return NetworkDevice.register({
    id: idValue ? NetworkDeviceId.from(idValue) : NetworkDeviceId.generate(),
    name: 'router-01',
    type: 'router',
    vendor: 'Cisco',
    ipAddress: '10.0.0.1',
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
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    countByStatus: jest.fn(),
    countByType: jest.fn(),
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('UpdateDeviceHandler', () => {
  describe('execute() — success', () => {
    it('calls repo.save after updating the device', async () => {
      // Arrange
      const device = makeDevice('device-id-1');
      const repo = makeRepo(device);
      const handler = new UpdateDeviceHandler(repo);
      const cmd = new UpdateDeviceCommand('device-id-1', 'org-abc', { name: 'renamed-router' });

      // Act
      await handler.execute(cmd);

      // Assert
      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith(device);
    });

    it('applies the partial update to the aggregate', async () => {
      // Arrange
      const device = makeDevice('device-id-2');
      const repo = makeRepo(device);
      const handler = new UpdateDeviceHandler(repo);
      const cmd = new UpdateDeviceCommand('device-id-2', 'org-abc', { vendor: 'Juniper' });

      // Act
      await handler.execute(cmd);

      // Assert
      expect(device.vendor).toBe('Juniper');
    });

    it('looks up the device using id and organizationId', async () => {
      // Arrange
      const device = makeDevice('device-id-3');
      const repo = makeRepo(device);
      const handler = new UpdateDeviceHandler(repo);

      // Act
      await handler.execute(new UpdateDeviceCommand('device-id-3', 'org-abc', {}));

      // Assert
      expect(repo.findById).toHaveBeenCalledWith('device-id-3', 'org-abc');
    });
  });

  describe('execute() — not found', () => {
    it('throws NotFoundException when device does not exist', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new UpdateDeviceHandler(repo);

      // Act & Assert
      await expect(
        handler.execute(new UpdateDeviceCommand('ghost-id', 'org-abc', { name: 'x' })),
      ).rejects.toThrow(NotFoundException);
    });

    it('does not call repo.save when device is missing', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new UpdateDeviceHandler(repo);

      // Act
      await expect(
        handler.execute(new UpdateDeviceCommand('ghost-id', 'org-abc', {})),
      ).rejects.toThrow();

      // Assert
      expect(repo.save).not.toHaveBeenCalled();
    });
  });
});
