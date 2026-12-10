import {
  GetFleetStatsHandler,
  GetFleetStatsByTypeHandler,
  GetFleetStatsBySiteHandler,
} from '../GetFleetStats.handler';
import {
  GetFleetStatsQuery,
  GetFleetStatsByTypeQuery,
  GetFleetStatsBySiteQuery,
} from '../../queries/GetFleetStats.query';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeDevice(overrides: { site?: string } = {}): NetworkDevice {
  return NetworkDevice.register({
    id: NetworkDeviceId.generate(),
    name: 'dev',
    type: 'router',
    vendor: 'Cisco',
    ipAddress: `10.${Math.floor(Math.random() * 255)}.0.1`,
    connectionProtocol: 'snmp-v2c',
    connectionConfig: {},
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: 'org-abc',
    site: overrides.site,
  });
}

function makeRepo(
  byStatus: Record<string, number> = {},
  byType: Record<string, number> = {},
  items: NetworkDevice[] = [],
): INetworkDeviceRepository {
  return {
    findById: jest.fn(),
    findAll: jest.fn().mockResolvedValue({ items, total: items.length }),
    findByIpAddress: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    countByStatus: jest.fn().mockResolvedValue(byStatus),
    countByType: jest.fn().mockResolvedValue(byType),
  };
}

// ── GetFleetStatsHandler ──────────────────────────────────────────────────────

describe('GetFleetStatsHandler', () => {
  it('aggregates byStatus and byType in parallel', async () => {
    // Arrange
    const repo = makeRepo(
      { online: 5, offline: 2, unknown: 1 },
      { router: 3, switch: 5 },
    );
    const handler = new GetFleetStatsHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsQuery('org-abc'));

    // Assert
    expect(repo.countByStatus).toHaveBeenCalledWith('org-abc');
    expect(repo.countByType).toHaveBeenCalledWith('org-abc');
    expect(result.byStatus).toEqual({ online: 5, offline: 2, unknown: 1 });
    expect(result.byType).toEqual({ router: 3, switch: 5 });
  });

  it('computes total as sum of all status counts', async () => {
    // Arrange
    const repo = makeRepo({ online: 10, offline: 3, degraded: 2, unknown: 1 }, {});
    const handler = new GetFleetStatsHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsQuery('org-abc'));

    // Assert
    expect(result.total).toBe(16);
  });

  it('returns total 0 when no devices exist', async () => {
    // Arrange
    const repo = makeRepo({}, {});
    const handler = new GetFleetStatsHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsQuery('org-abc'));

    // Assert
    expect(result.total).toBe(0);
  });
});

// ── GetFleetStatsByTypeHandler ────────────────────────────────────────────────

describe('GetFleetStatsByTypeHandler', () => {
  it('delegates to repo.countByType and returns the result', async () => {
    // Arrange
    const expected = { router: 4, firewall: 2 };
    const repo = makeRepo({}, expected);
    const handler = new GetFleetStatsByTypeHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsByTypeQuery('org-abc'));

    // Assert
    expect(repo.countByType).toHaveBeenCalledWith('org-abc');
    expect(result).toEqual(expected);
  });
});

// ── GetFleetStatsBySiteHandler ────────────────────────────────────────────────

describe('GetFleetStatsBySiteHandler', () => {
  it('groups devices by site correctly', async () => {
    // Arrange
    const devices = [
      makeDevice({ site: 'HQ' }),
      makeDevice({ site: 'HQ' }),
      makeDevice({ site: 'DC1' }),
    ];
    const repo = makeRepo({}, {}, devices);
    const handler = new GetFleetStatsBySiteHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsBySiteQuery('org-abc'));

    // Assert
    expect(result['HQ']).toBe(2);
    expect(result['DC1']).toBe(1);
  });

  it('groups devices without a site under "unassigned"', async () => {
    // Arrange
    const devices = [makeDevice({ site: undefined }), makeDevice({ site: undefined })];
    const repo = makeRepo({}, {}, devices);
    const handler = new GetFleetStatsBySiteHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsBySiteQuery('org-abc'));

    // Assert
    expect(result['unassigned']).toBe(2);
  });

  it('requests up to 1000 devices from the repo', async () => {
    // Arrange
    const repo = makeRepo({}, {}, []);
    const handler = new GetFleetStatsBySiteHandler(repo);

    // Act
    await handler.execute(new GetFleetStatsBySiteQuery('org-abc'));

    // Assert
    expect(repo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-abc', limit: 1000 }),
    );
  });

  it('returns empty object when there are no devices', async () => {
    // Arrange
    const repo = makeRepo({}, {}, []);
    const handler = new GetFleetStatsBySiteHandler(repo);

    // Act
    const result = await handler.execute(new GetFleetStatsBySiteQuery('org-abc'));

    // Assert
    expect(result).toEqual({});
  });
});
