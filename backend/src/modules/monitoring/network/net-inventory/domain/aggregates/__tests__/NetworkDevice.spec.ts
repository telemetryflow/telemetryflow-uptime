import { NetworkDevice } from '../NetworkDevice';
import { NetworkDeviceId } from '../../value-objects/NetworkDeviceId';
import { defaultCollectionConfig } from '../../value-objects/CollectionConfig';
import { InstanceStatusEnum } from '../../value-objects/InstanceStatus';

// ── helpers ────────────────────────────────────────────────────────────────────

function makeId(): NetworkDeviceId {
  return NetworkDeviceId.generate();
}

function baseRegisterParams() {
  return {
    id: makeId(),
    name: 'core-router-01',
    type: 'router' as const,
    vendor: 'Cisco',
    ipAddress: '10.0.0.1',
    connectionProtocol: 'snmp-v2c' as const,
    connectionConfig: { community: 'public' },
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: 'org-abc',
  };
}

function makeDevice(overrides: Partial<ReturnType<typeof baseRegisterParams>> = {}) {
  return NetworkDevice.register({ ...baseRegisterParams(), ...overrides });
}

// ── NetworkDevice.register ────────────────────────────────────────────────────

describe('NetworkDevice.register()', () => {
  it('creates a device with the supplied fields', () => {
    // Arrange
    const params = baseRegisterParams();

    // Act
    const device = NetworkDevice.register(params);

    // Assert
    expect(device.name).toBe('core-router-01');
    expect(device.type).toBe('router');
    expect(device.vendor).toBe('Cisco');
    expect(device.ipAddress).toBe('10.0.0.1');
    expect(device.connectionProtocol).toBe('snmp-v2c');
    expect(device.organizationId).toBe('org-abc');
  });

  it('initialises status to UNKNOWN', () => {
    const device = makeDevice();
    expect(device.status).toBe(InstanceStatusEnum.UNKNOWN);
  });

  it('initialises errorCount to 0', () => {
    const device = makeDevice();
    expect(device.errorCount).toBe(0);
  });

  it('initialises tags to an empty array when not provided', () => {
    const device = makeDevice();
    expect(device.tags).toEqual([]);
  });

  it('initialises rules to an empty array when not provided', () => {
    const device = makeDevice();
    expect(device.rules).toEqual([]);
  });

  it('applies defaultCollectionConfig when collectionConfig is omitted', () => {
    const params = { ...baseRegisterParams() };
    delete (params as any).collectionConfig;
    const device = NetworkDevice.register(params as any);
    expect(device.collectionConfig).toEqual(defaultCollectionConfig());
  });

  it('preserves optional fields when supplied', () => {
    const device = NetworkDevice.register({
      ...baseRegisterParams(),
      displayName: 'Core Router',
      model: 'ASR 9000',
      location: 'DC1',
      site: 'HQ',
      agentId: 'agent-42',
      workspaceId: 'ws-1',
    });
    expect(device.displayName).toBe('Core Router');
    expect(device.model).toBe('ASR 9000');
    expect(device.location).toBe('DC1');
    expect(device.site).toBe('HQ');
    expect(device.agentId).toBe('agent-42');
    expect(device.workspaceId).toBe('ws-1');
  });

  it('sets createdAt and updatedAt to a recent date', () => {
    const before = Date.now();
    const device = makeDevice();
    const after = Date.now();
    expect(device.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(device.createdAt.getTime()).toBeLessThanOrEqual(after);
    expect(device.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
  });
});

// ── NetworkDevice.reconstitute ────────────────────────────────────────────────

describe('NetworkDevice.reconstitute()', () => {
  it('restores all props from persistence snapshot', () => {
    // Arrange
    const id = makeId();
    const now = new Date();
    const props = {
      id,
      name: 'edge-switch-01',
      type: 'switch' as const,
      vendor: 'Juniper',
      ipAddress: '192.168.1.1',
      connectionProtocol: 'snmp-v3' as const,
      connectionConfig: {},
      collectionConfig: defaultCollectionConfig(),
      metadata: {},
      status: InstanceStatusEnum.ONLINE,
      errorCount: 2,
      lastError: 'timeout',
      tags: [],
      rules: [],
      organizationId: 'org-xyz',
      createdAt: now,
      updatedAt: now,
    };

    // Act
    const device = NetworkDevice.reconstitute(props);

    // Assert
    expect(device.id.value).toBe(id.value);
    expect(device.name).toBe('edge-switch-01');
    expect(device.status).toBe(InstanceStatusEnum.ONLINE);
    expect(device.errorCount).toBe(2);
    expect(device.lastError).toBe('timeout');
  });

  it('does not alter status — it is set to whatever was persisted', () => {
    const props = {
      ...baseRegisterParams(),
      status: InstanceStatusEnum.MAINTENANCE,
      errorCount: 0,
      tags: [],
      rules: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const device = NetworkDevice.reconstitute(props);
    expect(device.status).toBe(InstanceStatusEnum.MAINTENANCE);
  });
});

// ── update() ──────────────────────────────────────────────────────────────────

describe('NetworkDevice.update()', () => {
  it('changes the supplied fields', () => {
    // Arrange
    const device = makeDevice();

    // Act
    device.update({ name: 'renamed-router', vendor: 'Juniper' });

    // Assert
    expect(device.name).toBe('renamed-router');
    expect(device.vendor).toBe('Juniper');
  });

  it('bumps updatedAt', () => {
    const device = makeDevice();
    const before = device.updatedAt.getTime();
    device.update({ name: 'x' });
    expect(device.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('does not touch fields not in the partial', () => {
    const device = makeDevice();
    device.update({ vendor: 'Arista' });
    expect(device.name).toBe('core-router-01');
    expect(device.ipAddress).toBe('10.0.0.1');
  });
});

// ── markOnline() ──────────────────────────────────────────────────────────────

describe('NetworkDevice.markOnline()', () => {
  it('sets status to ONLINE', () => {
    const device = makeDevice();
    device.markOnline();
    expect(device.status).toBe(InstanceStatusEnum.ONLINE);
  });

  it('resets errorCount to 0', () => {
    const device = makeDevice();
    device.incrementError('err');
    device.markOnline();
    expect(device.errorCount).toBe(0);
  });

  it('clears lastError', () => {
    const device = makeDevice();
    device.incrementError('some error');
    device.markOnline();
    expect(device.lastError).toBeUndefined();
  });

  it('sets lastSeenAt', () => {
    const before = Date.now();
    const device = makeDevice();
    device.markOnline();
    expect(device.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('merges optional metadata', () => {
    const device = makeDevice();
    device.markOnline({ sysName: 'router01' });
    expect(device.metadata['sysName']).toBe('router01');
  });
});

// ── markOffline() ─────────────────────────────────────────────────────────────

describe('NetworkDevice.markOffline()', () => {
  it('sets status to OFFLINE', () => {
    const device = makeDevice();
    device.markOffline();
    expect(device.status).toBe(InstanceStatusEnum.OFFLINE);
  });
});

// ── markDegraded() ───────────────────────────────────────────────────────────

describe('NetworkDevice.markDegraded()', () => {
  it('sets status to DEGRADED and records the error', () => {
    const device = makeDevice();
    device.markDegraded('high latency');
    expect(device.status).toBe(InstanceStatusEnum.DEGRADED);
    expect(device.lastError).toBe('high latency');
  });
});

// ── startMaintenance() / endMaintenance() ─────────────────────────────────────

describe('NetworkDevice maintenance lifecycle', () => {
  it('startMaintenance sets MAINTENANCE status', () => {
    const device = makeDevice();
    device.startMaintenance();
    expect(device.status).toBe(InstanceStatusEnum.MAINTENANCE);
  });

  it('startMaintenance records until date when provided', () => {
    const until = new Date('2099-01-01');
    const device = makeDevice();
    device.startMaintenance(until);
    expect(device.maintenanceUntil).toEqual(until);
  });

  it('endMaintenance resets status to UNKNOWN and clears until', () => {
    const device = makeDevice();
    device.startMaintenance(new Date('2099-01-01'));
    device.endMaintenance();
    expect(device.status).toBe(InstanceStatusEnum.UNKNOWN);
    expect(device.maintenanceUntil).toBeUndefined();
  });
});

// ── incrementError() / resetErrors() ─────────────────────────────────────────

describe('NetworkDevice error tracking', () => {
  it('incrementError increases errorCount and sets lastError', () => {
    const device = makeDevice();
    device.incrementError('timeout');
    device.incrementError('timeout');
    expect(device.errorCount).toBe(2);
    expect(device.lastError).toBe('timeout');
  });

  it('resetErrors clears count and lastError', () => {
    const device = makeDevice();
    device.incrementError('err');
    device.resetErrors();
    expect(device.errorCount).toBe(0);
    expect(device.lastError).toBeUndefined();
  });
});

// ── replaceTags() ─────────────────────────────────────────────────────────────

describe('NetworkDevice.replaceTags()', () => {
  it('replaces the tags array with new DeviceTag instances', () => {
    const device = makeDevice();
    device.replaceTags([
      { key: 'env', value: 'prod' },
      { key: 'region', value: 'us-east-1' },
    ]);
    expect(device.tags).toHaveLength(2);
    expect(device.tags[0].key).toBe('env');
    expect(device.tags[0].value).toBe('prod');
    expect(device.tags[1].key).toBe('region');
  });

  it('empties tags when called with an empty array', () => {
    const device = makeDevice();
    device.replaceTags([{ key: 'k', value: 'v' }]);
    device.replaceTags([]);
    expect(device.tags).toHaveLength(0);
  });

  it('links each tag to the device id', () => {
    const device = makeDevice();
    device.replaceTags([{ key: 'tier', value: 'core' }]);
    expect(device.tags[0].deviceId).toBe(device.id.value);
  });
});

// ── getProps() ────────────────────────────────────────────────────────────────

describe('NetworkDevice.getProps()', () => {
  it('returns a shallow copy of props (not the same reference)', () => {
    const device = makeDevice();
    const props = device.getProps();
    expect(props).toBeDefined();
    expect(props.name).toBe(device.name);
    // Mutating the copy must not affect the aggregate
    (props as any).name = 'mutated';
    expect(device.name).toBe('core-router-01');
  });
});
