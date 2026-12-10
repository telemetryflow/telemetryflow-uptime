import { ListDevicesHandler } from '../ListDevices.handler';
import { ListDevicesQuery } from '../../queries/ListDevices.query';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';
import { InstanceStatusEnum } from '../../../domain/value-objects/InstanceStatus';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeDevice(name: string): NetworkDevice {
  return NetworkDevice.register({
    id: NetworkDeviceId.generate(),
    name,
    type: 'switch',
    vendor: 'Arista',
    ipAddress: `10.0.0.${Math.floor(Math.random() * 253) + 1}`,
    connectionProtocol: 'snmp-v2c',
    connectionConfig: {},
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: 'org-abc',
  });
}

function makeRepo(items: NetworkDevice[] = [], total?: number): INetworkDeviceRepository {
  return {
    findById: jest.fn(),
    findAll: jest.fn().mockResolvedValue({ items, total: total ?? items.length }),
    findByIpAddress: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    countByStatus: jest.fn(),
    countByType: jest.fn(),
  };
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('ListDevicesHandler', () => {
  it('returns the result from the repository unchanged', async () => {
    // Arrange
    const devices = [makeDevice('sw-01'), makeDevice('sw-02')];
    const repo = makeRepo(devices);
    const handler = new ListDevicesHandler(repo);
    const query = new ListDevicesQuery({ organizationId: 'org-abc' });

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.items).toHaveLength(2);
    expect(result.total).toBe(2);
  });

  it('passes filters to repo.findAll', async () => {
    // Arrange
    const repo = makeRepo();
    const handler = new ListDevicesHandler(repo);
    const filters = {
      organizationId: 'org-abc',
      type: 'router',
      status: InstanceStatusEnum.ONLINE,
      site: 'HQ',
      environment: 'production',
      search: 'core',
      page: 2,
      limit: 10,
    };
    const query = new ListDevicesQuery(filters);

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findAll).toHaveBeenCalledWith(filters);
  });

  it('returns empty list when no devices match', async () => {
    // Arrange
    const repo = makeRepo([]);
    const handler = new ListDevicesHandler(repo);
    const query = new ListDevicesQuery({ organizationId: 'org-empty' });

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('calls repo.findAll exactly once per execute', async () => {
    // Arrange
    const repo = makeRepo();
    const handler = new ListDevicesHandler(repo);

    // Act
    await handler.execute(new ListDevicesQuery({ organizationId: 'org-abc' }));

    // Assert
    expect(repo.findAll).toHaveBeenCalledTimes(1);
  });
});
