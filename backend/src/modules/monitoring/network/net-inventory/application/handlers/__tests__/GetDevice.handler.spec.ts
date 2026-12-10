import { NotFoundException } from '@nestjs/common';
import { GetDeviceHandler } from '../GetDevice.handler';
import { GetDeviceQuery } from '../../queries/GetDevice.query';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeDevice(id?: NetworkDeviceId): NetworkDevice {
  return NetworkDevice.register({
    id: id ?? NetworkDeviceId.generate(),
    name: 'fw-01',
    type: 'firewall',
    vendor: 'Palo Alto',
    ipAddress: '10.0.1.1',
    connectionProtocol: 'api',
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
    delete: jest.fn(),
    countByStatus: jest.fn(),
    countByType: jest.fn(),
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('GetDeviceHandler', () => {
  describe('execute() — found', () => {
    it('returns the device from the repository', async () => {
      // Arrange
      const device = makeDevice();
      const repo = makeRepo(device);
      const handler = new GetDeviceHandler(repo);
      const query = new GetDeviceQuery(device.id.value, 'org-abc');

      // Act
      const result = await handler.execute(query);

      // Assert
      expect(result).toBe(device);
    });

    it('passes id and organizationId to repo.findById', async () => {
      // Arrange
      const id = NetworkDeviceId.generate();
      const device = makeDevice(id);
      const repo = makeRepo(device);
      const handler = new GetDeviceHandler(repo);

      // Act
      await handler.execute(new GetDeviceQuery(id.value, 'org-abc'));

      // Assert
      expect(repo.findById).toHaveBeenCalledWith(id.value, 'org-abc');
    });

    it('calls repo.findById exactly once', async () => {
      // Arrange
      const device = makeDevice();
      const repo = makeRepo(device);
      const handler = new GetDeviceHandler(repo);

      // Act
      await handler.execute(new GetDeviceQuery(device.id.value, 'org-abc'));

      // Assert
      expect(repo.findById).toHaveBeenCalledTimes(1);
    });
  });

  describe('execute() — not found', () => {
    it('throws NotFoundException when repo returns null', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new GetDeviceHandler(repo);
      const query = new GetDeviceQuery('non-existent-id', 'org-abc');

      // Act & Assert
      await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
    });

    it('includes the device id in the error message', async () => {
      // Arrange
      const repo = makeRepo(null);
      const handler = new GetDeviceHandler(repo);

      // Act & Assert
      await expect(
        handler.execute(new GetDeviceQuery('missing-id', 'org-abc')),
      ).rejects.toThrow('missing-id');
    });
  });
});
