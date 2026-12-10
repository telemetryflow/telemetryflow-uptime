import { NotFoundException } from '@nestjs/common';
import {
  TestReachabilityHandler,
  TestReachabilityAdHocHandler,
} from '../TestReachability.handler';
import { TestReachabilityCommand, TestReachabilityAdHocCommand } from '../../commands/TestReachability.command';
import { INetworkDeviceRepository } from '../../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import {
  ReachabilityProbeService,
  ReachabilityProbeResult,
} from '../../../infrastructure/services/ReachabilityProbe.service';

// ── mock repo factory ───────────────────────────────────────────────────────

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

function makeProbe(overrides: Partial<ReachabilityProbeService> = {}): jest.Mocked<ReachabilityProbeService> {
  return {
    probe: jest.fn(),
    isSnmpAvailable: jest.fn().mockReturnValue(true),
    ...overrides,
  } as unknown as jest.Mocked<ReachabilityProbeService>;
}

function makeDevice(overrides: {
  ipAddress?: string;
  managementIp?: string;
  connectionProtocol?: string;
  port?: number;
  connectionConfig?: { credentials?: Record<string, unknown>; port?: number };
} = {}): NetworkDevice {
  return {
    ipAddress: overrides.ipAddress ?? '10.0.0.1',
    managementIp: overrides.managementIp,
    connectionProtocol: overrides.connectionProtocol ?? 'snmp-v2c',
    port: overrides.port,
    connectionConfig: overrides.connectionConfig ?? { credentials: { community: 'public' } },
  } as unknown as NetworkDevice;
}

const OK: ReachabilityProbeResult = { reachable: true, latencyMs: 12.7, method: 'snmp-v2c' };

// ── TestReachabilityHandler ──────────────────────────────────────────────────

describe('TestReachabilityHandler', () => {
  it('throws NotFoundException when the device does not exist', async () => {
    const repo = makeRepo();
    const handler = new TestReachabilityHandler(repo, makeProbe());

    await expect(
      handler.execute(new TestReachabilityCommand('missing', 'org-1')),
    ).rejects.toThrow(NotFoundException);
  });

  it('probes using managementIp when present, falling back to ipAddress', async () => {
    const repo = makeRepo({ findById: jest.fn().mockResolvedValue(makeDevice({ managementIp: '10.0.0.9' })) });
    const probe = makeProbe();
    probe.probe.mockResolvedValue(OK);
    const handler = new TestReachabilityHandler(repo, probe);

    await handler.execute(new TestReachabilityCommand('dev-1', 'org-1'));

    expect(probe.probe).toHaveBeenCalledWith(expect.objectContaining({ host: '10.0.0.9' }));
  });

  it('uses ipAddress when managementIp is not set', async () => {
    const repo = makeRepo({ findById: jest.fn().mockResolvedValue(makeDevice()) });
    const probe = makeProbe();
    probe.probe.mockResolvedValue(OK);
    const handler = new TestReachabilityHandler(repo, probe);

    await handler.execute(new TestReachabilityCommand('dev-1', 'org-1'));

    expect(probe.probe).toHaveBeenCalledWith(expect.objectContaining({
      host: '10.0.0.1',
      protocol: 'snmp-v2c',
    }));
  });

  it('forwards port and credentials from the device connectionConfig', async () => {
    const repo = makeRepo({
      findById: jest.fn().mockResolvedValue(
        makeDevice({
          port: 161,
          connectionConfig: { port: 161, credentials: { community: 'private' } },
        }),
      ),
    });
    const probe = makeProbe();
    probe.probe.mockResolvedValue(OK);
    const handler = new TestReachabilityHandler(repo, probe);

    await handler.execute(new TestReachabilityCommand('dev-1', 'org-1'));

    expect(probe.probe).toHaveBeenCalledWith(expect.objectContaining({
      port: 161,
      credentials: { community: 'private' },
    }));
  });

  it('returns the probe result with checkedAt and rounded latency', async () => {
    const repo = makeRepo({ findById: jest.fn().mockResolvedValue(makeDevice()) });
    const probe = makeProbe();
    probe.probe.mockResolvedValue({ reachable: false, latencyMs: 99.6, method: 'icmp', error: 'timeout' });
    const handler = new TestReachabilityHandler(repo, probe);

    const result = await handler.execute(new TestReachabilityCommand('dev-1', 'org-1'));

    expect(result).toMatchObject({
      reachable: false,
      latencyMs: 100,
      method: 'icmp',
      error: 'timeout',
    });
    expect(result.checkedAt).toBeInstanceOf(Date);
  });
});

// ── TestReachabilityAdHocHandler ─────────────────────────────────────────────

describe('TestReachabilityAdHocHandler', () => {
  it('probes the host/protocol/port/credentials from the command', async () => {
    const probe = makeProbe();
    probe.probe.mockResolvedValue(OK);
    const handler = new TestReachabilityAdHocHandler(probe);

    await handler.execute(
      new TestReachabilityAdHocCommand('192.168.1.1', 'ssh', 2222, { user: 'admin' }),
    );

    expect(probe.probe).toHaveBeenCalledWith({
      host: '192.168.1.1',
      protocol: 'ssh',
      port: 2222,
      credentials: { user: 'admin' },
    });
  });

  it('returns the probe result with checkedAt and rounded latency', async () => {
    const probe = makeProbe();
    probe.probe.mockResolvedValue({ reachable: true, latencyMs: 5.4, method: 'icmp' });
    const handler = new TestReachabilityAdHocHandler(probe);

    const result = await handler.execute(
      new TestReachabilityAdHocCommand('1.1.1.1', 'icmp'),
    );

    expect(result.reachable).toBe(true);
    expect(result.latencyMs).toBe(5);
    expect(result.method).toBe('icmp');
    expect(result.checkedAt).toBeInstanceOf(Date);
  });

  it('passes undefined port/credentials when omitted', async () => {
    const probe = makeProbe();
    probe.probe.mockResolvedValue(OK);
    const handler = new TestReachabilityAdHocHandler(probe);

    await handler.execute(new TestReachabilityAdHocCommand('1.1.1.1', 'icmp'));

    expect(probe.probe).toHaveBeenCalledWith({
      host: '1.1.1.1',
      protocol: 'icmp',
      port: undefined,
      credentials: undefined,
    });
  });
});
