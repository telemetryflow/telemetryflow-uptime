import { Test, TestingModule } from '@nestjs/testing';
import { Socket } from 'node:net';

jest.mock('node:child_process');
jest.mock('node:net', () => {
  const actual = jest.requireActual('node:net');
  return {
    ...actual,
    Socket: jest.fn(),
  };
});

// When true, the virtual net-snmp mock simulates a missing package so that
// `require('net-snmp')` throws, exercising the catch block in loadSnmpModule.
let mockSnmpMissing = false;

// ReachabilityProbeService does `require('net-snmp')` in its constructor.
// We mock the module so it resolves to a fake snmp module.
jest.mock('net-snmp', () => {
  if (mockSnmpMissing) {
    throw new Error("Cannot find module 'net-snmp'");
  }
  return {
    Version2c: 1,
    Version3: 3,
    SecurityLevel: { noAuthNoPriv: 0, authNoPriv: 1, authPriv: 3 },
    AuthProtocols: { md5: 0, sha: 1, sha256: 2, sha512: 3 },
    PrivProtocols: { des: 0, aes: 1, aes256b: 2 },
    createSession: jest.fn(),
    createV3Session: jest.fn(),
  };
}, { virtual: true });

import { exec } from 'node:child_process';
import { ReachabilityProbeService } from '../ReachabilityProbe.service';

const execMock = exec as unknown as jest.Mock;
// promisify(exec) returns a function that calls exec with a node-style callback.
// We control the outcome by invoking that callback.
type ExecCallback = (err: Error | null, stdout: string, stderr: string) => void;
let lastExecCallback: ExecCallback | null = null;

beforeEach(() => {
  execMock.mockImplementation((_cmd: string, _opts: unknown, cb: ExecCallback) => {
    lastExecCallback = cb;
    return undefined as any;
  });
});

// Helper to resolve the most recent exec call synchronously.
function resolveExec(stdout = '', stderr = '') {
  if (!lastExecCallback) throw new Error('no exec call captured');
  lastExecCallback(null, stdout, stderr);
  lastExecCallback = null;
}
function rejectExec(err: any, opts?: { stderr?: string; stdout?: string }) {
  if (!lastExecCallback) throw new Error('no exec call captured');
  const stderr = opts?.stderr ?? '';
  const stdout = opts?.stdout ?? '';
  // child_process attaches stderr/stdout to the error object on failure.
  if (err && typeof err === 'object') {
    (err as any).stderr = stderr;
    (err as any).stdout = stdout;
  }
  lastExecCallback(err, stdout, stderr);
  lastExecCallback = null;
}

function fakeSocket(connecting: { ok: boolean; errMsg?: string }) {
  const handlers: Record<string, (...args: any[]) => void> = {};
  const socket = {
    connect: jest.fn(() => {
      // Defer to next tick so listeners can attach.
      setImmediate(() => {
        if (connecting.ok) handlers.connect?.();
        else handlers.error?.(new Error(connecting.errMsg ?? 'ECONNREFUSED'));
      });
    }),
    once: jest.fn((event: string, fn: (...args: any[]) => void) => {
      handlers[event] = fn;
    }),
    removeAllListeners: jest.fn(),
    destroy: jest.fn(),
  };
  return socket;
}

/** A socket that never connects nor errors — used to test TCP timeout. */
function silentSocket() {
  return {
    connect: jest.fn(),
    once: jest.fn(),
    removeAllListeners: jest.fn(),
    destroy: jest.fn(),
  };
}

/** Temporarily override process.platform for OS-specific ping flag tests. */
function mockPlatform(platform: string): () => void {
  const original = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  return () => {
    if (original) Object.defineProperty(process, 'platform', original);
  };
}

describe('ReachabilityProbeService', () => {
  let service: ReachabilityProbeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ReachabilityProbeService],
    }).compile();
    service = module.get(ReachabilityProbeService);
  });

  describe('isSnmpAvailable', () => {
    it('reports snmp available when the mock module resolved', () => {
      expect(service.isSnmpAvailable()).toBe(true);
    });
  });

  describe('probe() — routing', () => {
    it('routes icmp to an ICMP ping', async () => {
      const promise = service.probe({ host: '10.0.0.1', protocol: 'icmp' });
      resolveExec();
      const result = await promise;

      expect(result.method).toBe('icmp');
      expect(result.reachable).toBe(true);
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('routes an unknown protocol to icmp by default', async () => {
      const promise = service.probe({ host: '10.0.0.2', protocol: 'totally-bogus' });
      resolveExec();
      const result = await promise;

      expect(result.method).toBe('icmp');
    });

    it('defaults to icmp when protocol is undefined', async () => {
      const promise = service.probe({ host: '10.0.0.2', protocol: undefined as any });
      resolveExec();
      const result = await promise;

      expect(result.method).toBe('icmp');
    });

    it('routes ssh/api/agent/restconf/netconf to a TCP connect', async () => {
      const socket = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.3', protocol: 'ssh' });

      expect(result.method).toBe('ssh');
      expect(result.reachable).toBe(true);
      expect(socket.connect).toHaveBeenCalledWith({ host: '10.0.0.3', port: 22 });
    });

    it('applies per-protocol default ports', async () => {
      // ssh → 22
      const s1 = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => s1 as any);
      await service.probe({ host: '10.0.0.3', protocol: 'ssh' });
      expect(s1.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 22 }));

      // netconf → 830
      const s2 = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => s2 as any);
      await service.probe({ host: '10.0.0.3', protocol: 'netconf' });
      expect(s2.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 830 }));

      // restconf → 443
      const s3 = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => s3 as any);
      await service.probe({ host: '10.0.0.3', protocol: 'restconf' });
      expect(s3.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 443 }));

      // api → 443
      const s4 = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => s4 as any);
      await service.probe({ host: '10.0.0.3', protocol: 'api' });
      expect(s4.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 443 }));

      // agent → 8080
      const s5 = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => s5 as any);
      await service.probe({ host: '10.0.0.3', protocol: 'agent' });
      expect(s5.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 8080 }));
    });

    it('honours an explicitly provided port over the default', async () => {
      const socket = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => socket as any);

      await service.probe({ host: '10.0.0.3', protocol: 'ssh', port: 2222 });
      expect(socket.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 2222 }));
    });

    it('reports unreachable when no host is given', async () => {
      const result = await service.probe({ host: '', protocol: 'icmp' });
      expect(result.reachable).toBe(false);
      expect(result.error).toMatch(/host/i);
    });

    it('is case-insensitive for protocol names', async () => {
      const socket = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.3', protocol: 'SSH' });

      expect(result.method).toBe('ssh');
      expect(socket.connect).toHaveBeenCalledWith(expect.objectContaining({ port: 22 }));
    });
  });

  describe('probeIcmp', () => {
    it('reports reachable=true on ping success', async () => {
      const promise = service.probe({ host: '1.1.1.1', protocol: 'icmp' });
      resolveExec();
      const result = await promise;

      expect(result).toMatchObject({ reachable: true, method: 'icmp' });
      expect(result.error).toBeUndefined();
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it('reports reachable=false with stderr-derived message on ping failure', async () => {
      const promise = service.probe({ host: '192.0.2.123', protocol: 'icmp' });
      rejectExec(new Error('ping failed'), { stderr: 'host unreachable' });
      const result = await promise;

      expect(result.reachable).toBe(false);
      expect(result.method).toBe('icmp');
      expect(result.error).toBe('host unreachable');
    });

    it('falls back to stdout first line when stderr is empty', async () => {
      const promise = service.probe({ host: '192.0.2.124', protocol: 'icmp' });
      rejectExec(new Error('ping failed'), { stdout: 'request timeout\nsecond line' });
      const result = await promise;

      expect(result.error).toBe('request timeout');
    });

    it('falls back to error message when stderr and stdout are empty', async () => {
      const promise = service.probe({ host: '192.0.2.125', protocol: 'icmp' });
      rejectExec(new Error('ping exit code 2'));
      const result = await promise;

      expect(result.error).toBe('ping exit code 2');
    });

    it('uses generic message when error has no message', async () => {
      const promise = service.probe({ host: '192.0.2.126', protocol: 'icmp' });
      rejectExec({ name: 'Error' } as any);
      const result = await promise;

      expect(result.error).toBe('ICMP ping failed');
    });

    it('handles error where stderr/stdout are not strings', async () => {
      // Bypass rejectExec (which always coerces stderr/stdout to strings)
      // to cover the `typeof !== 'string'` false branch in normalizePingError.
      const promise = service.probe({ host: '192.0.2.130', protocol: 'icmp' });
      if (!lastExecCallback) throw new Error('no exec call captured');
      // Error with stderr/stdout as non-strings — typeof check returns false.
      const err: any = { message: 'non-string streams' };
      lastExecCallback(err, undefined as any, undefined as any);
      lastExecCallback = null;

      const result = await promise;

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('non-string streams');
    });

    it('uses -n -w flags on win32', async () => {
      const restore = mockPlatform('win32');

      const promise = service.probe({ host: '10.0.0.1', protocol: 'icmp' });
      resolveExec();
      await promise;

      const cmd = execMock.mock.calls[execMock.mock.calls.length - 1][0] as string;
      expect(cmd).toBe('ping -n 1 -w 2000 10.0.0.1');

      restore();
    });

    it('uses -c -W flags on linux', async () => {
      const restore = mockPlatform('linux');

      const promise = service.probe({ host: '10.0.0.1', protocol: 'icmp' });
      resolveExec();
      await promise;

      const cmd = execMock.mock.calls[execMock.mock.calls.length - 1][0] as string;
      expect(cmd).toBe('ping -c 1 -W 2 10.0.0.1');

      restore();
    });

    it('uses -c -t flags on darwin', async () => {
      const restore = mockPlatform('darwin');

      const promise = service.probe({ host: '10.0.0.1', protocol: 'icmp' });
      resolveExec();
      await promise;

      const cmd = execMock.mock.calls[execMock.mock.calls.length - 1][0] as string;
      expect(cmd).toBe('ping -c 1 -t 2 10.0.0.1');

      restore();
    });

    it('shell-escapes hosts containing special characters', async () => {
      const promise = service.probe({ host: 'host;rm -rf /', protocol: 'icmp' });
      resolveExec();
      await promise;

      const cmd = execMock.mock.calls[execMock.mock.calls.length - 1][0] as string;
      // The dangerous host should be wrapped in single quotes.
      expect(cmd).toContain("'");
      expect(cmd).not.toMatch(/rm -rf \/( |$)/);
    });

    it('shell-escapes hosts with embedded single quotes', async () => {
      const promise = service.probe({ host: "host'name", protocol: 'icmp' });
      resolveExec();
      await promise;

      const cmd = execMock.mock.calls[execMock.mock.calls.length - 1][0] as string;
      // Escaped single quote: '\'' inside single-quoted string.
      expect(cmd).toContain("'\\''");
    });
  });

  describe('probeTcp', () => {
    it('reports reachable=true on successful connect', async () => {
      const socket = fakeSocket({ ok: true });
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.5', protocol: 'api', port: 8443 });

      expect(result.reachable).toBe(true);
      expect(result.method).toBe('api');
      expect(socket.destroy).toHaveBeenCalled();
    });

    it('reports reachable=false with error on connect error', async () => {
      const socket = fakeSocket({ ok: false, errMsg: 'ECONNREFUSED' });
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.5', protocol: 'agent', port: 8081 });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('ECONNREFUSED');
    });

    it('reports timeout when connect does not complete in time', async () => {
      jest.useFakeTimers();
      const socket = silentSocket();
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const promise = service.probe({ host: '10.0.0.99', protocol: 'ssh', port: 22 });

      // Advance past the TCP_TIMEOUT_MS (5000).
      jest.advanceTimersByTime(5001);

      const result = await promise;

      expect(result.reachable).toBe(false);
      expect(result.error).toMatch(/timed out/);
      expect(result.method).toBe('ssh');
      expect(socket.destroy).toHaveBeenCalled();

      jest.useRealTimers();
    });

    it('uses generic error message when socket error has none', async () => {
      // Custom socket that emits an error object without a message property,
      // so the `err?.message ?? fallback` branch returns the fallback string.
      const handlers: Record<string, (...args: any[]) => void> = {};
      const socket = {
        connect: jest.fn(() => {
          setImmediate(() => handlers.error?.({ name: 'Error' } as any));
        }),
        once: jest.fn((event: string, fn: (...args: any[]) => void) => {
          handlers[event] = fn;
        }),
        removeAllListeners: jest.fn(),
        destroy: jest.fn(),
      };
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.5', protocol: 'ssh', port: 22 });

      expect(result.reachable).toBe(false);
      expect(result.error).toContain('TCP connect to 10.0.0.5:22 failed');
    });

    it('ignores duplicate settle when both connect and error fire', async () => {
      // Covers the `if (settled) return` guard: first event wins, second is ignored.
      const handlers: Record<string, (...args: any[]) => void> = {};
      const socket = {
        connect: jest.fn(() => {
          setImmediate(() => {
            handlers.connect?.();
            // A late error event arrives after settle — should be a no-op.
            handlers.error?.(new Error('late ECONNRESET'));
          });
        }),
        once: jest.fn((event: string, fn: (...args: any[]) => void) => {
          handlers[event] = fn;
        }),
        removeAllListeners: jest.fn(),
        destroy: jest.fn(),
      };
      jest.mocked(Socket).mockImplementation(() => socket as any);

      const result = await service.probe({ host: '10.0.0.6', protocol: 'ssh', port: 22 });

      expect(result.reachable).toBe(true);
      expect(result.method).toBe('ssh');
    });
  });

  describe('probeSnmp', () => {
    const netSnmp = require('net-snmp');

    afterEach(() => {
      jest.clearAllMocks();
    });

    it('creates a v2c session with community and resolves on sysUpTime GET', async () => {
      const close = jest.fn();
      const session = {
        get: jest.fn((_oids: string[], cb: (e: any) => void) => cb(null)),
        close,
      };
      netSnmp.createSession.mockReturnValue(session);

      const result = await service.probe({
        host: '10.0.0.7',
        protocol: 'snmp-v2c',
        port: 161,
        credentials: { community: 'private' },
      });

      expect(netSnmp.createSession).toHaveBeenCalledWith('10.0.0.7', 'private', expect.objectContaining({
        port: 161,
        version: netSnmp.Version2c,
        timeout: 3000,
        retries: 0,
      }));
      expect(session.get).toHaveBeenCalledWith(['1.3.6.1.2.1.1.3.0'], expect.any(Function));
      expect(result.reachable).toBe(true);
      expect(result.method).toBe('snmp-v2c');
      expect(close).toHaveBeenCalled();
    });

    it('defaults the v2c community to "public" when not supplied', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({ host: '10.0.0.8', protocol: 'snmp-v2c' });

      expect(netSnmp.createSession).toHaveBeenCalledWith('10.0.0.8', 'public', expect.any(Object));
    });

    it('defaults the SNMP port to 161 when not supplied', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({ host: '10.0.0.8', protocol: 'snmp-v2c' });

      expect(netSnmp.createSession).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(String),
        expect.objectContaining({ port: 161 }),
      );
    });

    // ── SNMP v2c failures ──────────────────────────────────────────────────

    it('reports unreachable=false when the SNMP GET errors', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(new Error('Request timed out'))),
        close: jest.fn(),
      });

      const result = await service.probe({ host: '10.0.0.10', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('Request timed out');
      expect(result.method).toBe('snmp-v2c');
    });

    it('reports unreachable when SNMP GET errors without a message', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb({ name: 'Error' })),
        close: jest.fn(),
      });

      const result = await service.probe({ host: '10.0.0.10', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('SNMP request failed');
    });

    it('reports unreachable when v2c session creation throws', async () => {
      netSnmp.createSession.mockImplementation(() => {
        throw new Error('bad transport');
      });

      const result = await service.probe({ host: '10.0.0.11', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('Failed to create SNMP session');
      expect(result.method).toBe('snmp-v2c');
    });

    // ── SNMP v3 ────────────────────────────────────────────────────────────

    it('creates a v3 session from security credentials', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      const result = await service.probe({
        host: '10.0.0.9',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA',
          authKey: 'authsecret',
          privProtocol: 'AES',
          privKey: 'privsecret',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        '10.0.0.9',
        expect.objectContaining({
          name: 'admin',
          level: netSnmp.SecurityLevel.authPriv,
          authProtocol: netSnmp.AuthProtocols.sha,
          privProtocol: netSnmp.PrivProtocols.aes,
        }),
        expect.objectContaining({ version: netSnmp.Version3 }),
      );
      expect(result.reachable).toBe(true);
      expect(result.method).toBe('snmp-v3');
    });

    it('maps authNoPriv security level', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.13',
        protocol: 'snmp-v3',
        credentials: { securityName: 'admin', securityLevel: 'authNoPriv', authProtocol: 'SHA', authKey: 'k' },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ level: netSnmp.SecurityLevel.authNoPriv }),
        expect.any(Object),
      );
    });

    it('defaults to noAuthNoPriv security level', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.14',
        protocol: 'snmp-v3',
        credentials: { securityName: 'admin' },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ level: netSnmp.SecurityLevel.noAuthNoPriv }),
        expect.any(Object),
      );
    });

    it('maps SHA256 auth protocol', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.15',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA256',
          authKey: 'k',
          privProtocol: 'AES',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ authProtocol: netSnmp.AuthProtocols.sha256 }),
        expect.any(Object),
      );
    });

    it('maps SHA512 auth protocol', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.16',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA512',
          authKey: 'k',
          privProtocol: 'AES',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ authProtocol: netSnmp.AuthProtocols.sha512 }),
        expect.any(Object),
      );
    });

    it('defaults unknown auth protocol to md5', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.17',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'UNKNOWN',
          authKey: 'k',
          privProtocol: 'AES',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ authProtocol: netSnmp.AuthProtocols.md5 }),
        expect.any(Object),
      );
    });

    it('maps AES256 priv protocol', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.18',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA',
          authKey: 'k',
          privProtocol: 'AES256',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ privProtocol: netSnmp.PrivProtocols.aes256b }),
        expect.any(Object),
      );
    });

    it('defaults unknown priv protocol to des', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.19',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA',
          authKey: 'k',
          privProtocol: 'UNKNOWN',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ privProtocol: netSnmp.PrivProtocols.des }),
        expect.any(Object),
      );
    });

    it('falls back to username when securityName is absent', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.20',
        protocol: 'snmp-v3',
        credentials: { username: 'root' },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ name: 'root' }),
        expect.any(Object),
      );
    });

    it('defaults v3 user name to noUser when neither securityName nor username is supplied', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.21',
        protocol: 'snmp-v3',
        credentials: {},
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ name: 'noUser' }),
        expect.any(Object),
      );
    });

    it('falls back to authPassword when authKey is absent', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.22',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA',
          authPassword: 'fallback-auth-pass',
          privProtocol: 'AES',
          privKey: 'k',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ authKey: 'fallback-auth-pass' }),
        expect.any(Object),
      );
    });

    it('falls back to privPassword when privKey is absent', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(),
      });

      await service.probe({
        host: '10.0.0.23',
        protocol: 'snmp-v3',
        credentials: {
          securityName: 'admin',
          securityLevel: 'authPriv',
          authProtocol: 'SHA',
          authKey: 'k',
          privProtocol: 'AES',
          privPassword: 'fallback-priv-pass',
        },
      });

      expect(netSnmp.createV3Session).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ privKey: 'fallback-priv-pass' }),
        expect.any(Object),
      );
    });

    it('reports unreachable when v3 session creation throws', async () => {
      netSnmp.createV3Session.mockImplementation(() => {
        throw new Error('invalid v3 engine');
      });

      const result = await service.probe({ host: '10.0.0.24', protocol: 'snmp-v3' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('Failed to create SNMP session');
    });

    it('reports unreachable when v3 GET errors', async () => {
      netSnmp.createV3Session.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(new Error('v3 timeout'))),
        close: jest.fn(),
      });

      const result = await service.probe({ host: '10.0.0.25', protocol: 'snmp-v3' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('v3 timeout');
    });

    it('ignores errors thrown by session.close()', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(null)),
        close: jest.fn(() => {
          throw new Error('socket already closed');
        }),
      });

      const result = await service.probe({ host: '10.0.0.26', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(true);
    });

    it('ignores errors thrown by session.close() on GET failure path', async () => {
      netSnmp.createSession.mockReturnValue({
        get: jest.fn((_o: string[], cb: (e: any) => void) => cb(new Error('get failed'))),
        close: jest.fn(() => {
          throw new Error('close failed');
        }),
      });

      const result = await service.probe({ host: '10.0.0.27', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toBe('get failed');
    });

    it('reports unreachable when net-snmp module is null', async () => {
      // Simulate the net-snmp package being unavailable at runtime.
      (service as any).snmpModule = null;

      const result = await service.probe({ host: '10.0.0.28', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toMatch(/net-snmp package not installed/);
      expect(result.method).toBe('snmp-v2c');

      // Restore for subsequent tests.
      (service as any).snmpModule = netSnmp;
    });

    it('reports unreachable when net-snmp module is null for v3', async () => {
      (service as any).snmpModule = null;

      const result = await service.probe({ host: '10.0.0.29', protocol: 'snmp-v3' });

      expect(result.reachable).toBe(false);
      expect(result.error).toMatch(/net-snmp package not installed/);
      expect(result.method).toBe('snmp-v3');

      (service as any).snmpModule = netSnmp;
    });
  });

  describe('loadSnmpModule', () => {
    it('logs a warning and marks snmp unavailable when the package is missing', () => {
      // Flip the virtual mock to simulate a missing package, then re-require
      // the service so its constructor re-runs loadSnmpModule.
      mockSnmpMissing = true;
      jest.resetModules();

      const { ReachabilityProbeService: NoSnmpService } =
        require('../ReachabilityProbe.service');
      const svc = new NoSnmpService();

      expect(svc.isSnmpAvailable()).toBe(false);

      // Restore for subsequent tests / siblings.
      mockSnmpMissing = false;
      jest.resetModules();
    });

    it('reports unreachable via probe when snmp module was never loaded', async () => {
      mockSnmpMissing = true;
      jest.resetModules();

      const { ReachabilityProbeService: NoSnmpService } =
        require('../ReachabilityProbe.service');
      const svc = new NoSnmpService();

      const result = await svc.probe({ host: '10.0.0.31', protocol: 'snmp-v2c' });

      expect(result.reachable).toBe(false);
      expect(result.error).toMatch(/net-snmp package not installed/);

      mockSnmpMissing = false;
      jest.resetModules();
    });
  });
});
