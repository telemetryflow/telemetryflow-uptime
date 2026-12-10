import 'reflect-metadata';
import {
  Monitor,
  MonitorType,
  MonitorStatus,
  HttpMethod,
  HttpConfig,
  SslConfig,
  NotificationConfig,
  UptimeStats,
} from '../domain/aggregates/Monitor';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeBaseProps(overrides: Partial<Parameters<typeof Monitor.create>[0]> = {}) {
  return {
    id: 'mon-00000000-0000-0000-0000-000000000001',
    name: 'Test Monitor',
    url: 'https://example.com',
    type: MonitorType.HTTPS,
    interval: 60,
    timeout: 30,
    retries: 3,
    retryInterval: 10,
    isActive: true,
    tags: [],
    organizationId: ORG_ID,
    consecutiveDownCount: 0,
    consecutiveUpCount: 0,
    ...overrides,
  };
}

describe('Monitor aggregate — create', () => {
  it('creates a monitor with PENDING status and default values', () => {
    const monitor = Monitor.create(makeBaseProps());

    expect(monitor.id).toBe('mon-00000000-0000-0000-0000-000000000001');
    expect(monitor.name).toBe('Test Monitor');
    expect(monitor.url).toBe('https://example.com');
    expect(monitor.type).toBe(MonitorType.HTTPS);
    expect(monitor.status).toBe(MonitorStatus.PENDING);
    expect(monitor.interval).toBe(60);
    expect(monitor.timeout).toBe(30);
    expect(monitor.retries).toBe(3);
    expect(monitor.isActive).toBe(true);
    expect(monitor.isPaused).toBe(false);
    expect(monitor.consecutiveDownCount).toBe(0);
    expect(monitor.consecutiveUpCount).toBe(0);
    expect(monitor.organizationId).toBe(ORG_ID);
    expect(monitor.tags).toEqual([]);
    expect(monitor.createdAt).toBeInstanceOf(Date);
    expect(monitor.updatedAt).toBeInstanceOf(Date);
  });

  it('sets nextCheckAt to now (immediately due) on creation', () => {
    const before = Date.now();
    const monitor = Monitor.create(makeBaseProps());
    const after = Date.now();

    expect(monitor.nextCheckAt).toBeInstanceOf(Date);
    expect(monitor.nextCheckAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(monitor.nextCheckAt!.getTime()).toBeLessThanOrEqual(after + 10);
  });

  it('stores HTTP config when provided', () => {
    const httpConfig: HttpConfig = {
      method: HttpMethod.POST,
      headers: { 'Content-Type': 'application/json' },
      body: '{"hello": "world"}',
      acceptedStatusCodes: [200, 201],
      maxRedirects: 3,
      ignoreTlsErrors: false,
    };

    const monitor = Monitor.create(makeBaseProps({ httpConfig }));

    expect(monitor.httpConfig).toEqual(httpConfig);
  });

  it('stores SSL config when provided', () => {
    const sslConfig: SslConfig = { expiryDaysWarning: 30 };
    const monitor = Monitor.create(makeBaseProps({ sslConfig }));

    expect(monitor.sslConfig).toEqual(sslConfig);
  });

  it('stores notification config when provided', () => {
    const notificationConfig: NotificationConfig = {
      channels: ['chan-1', 'chan-2'],
      alertAfterDownCount: 2,
      notifyOnRecovery: true,
    };

    const monitor = Monitor.create(makeBaseProps({ notificationConfig }));

    expect(monitor.notificationConfig).toEqual(notificationConfig);
  });

  it('stores tags array', () => {
    const monitor = Monitor.create(makeBaseProps({ tags: ['production', 'api'] }));
    expect(monitor.tags).toEqual(['production', 'api']);
  });

  it('creates TCP monitor with correct type', () => {
    const monitor = Monitor.create(makeBaseProps({ type: MonitorType.TCP, url: 'tcp://db.example.com:5432' }));
    expect(monitor.type).toBe(MonitorType.TCP);
  });

  it('creates DNS monitor with correct type', () => {
    const monitor = Monitor.create(makeBaseProps({ type: MonitorType.DNS, url: 'https://example.com' }));
    expect(monitor.type).toBe(MonitorType.DNS);
  });

  it('creates SSL_CERTIFICATE monitor with correct type', () => {
    const monitor = Monitor.create(makeBaseProps({ type: MonitorType.SSL_CERTIFICATE, url: 'https://example.com' }));
    expect(monitor.type).toBe(MonitorType.SSL_CERTIFICATE);
  });

  it('creates PING (ICMP) monitor', () => {
    const monitor = Monitor.create(makeBaseProps({ type: MonitorType.PING, url: 'https://8.8.8.8' }));
    expect(monitor.type).toBe(MonitorType.PING);
  });
});

describe('Monitor aggregate — reconstitute', () => {
  it('reconstitutes from full props without changing data', () => {
    const now = new Date();
    const fullProps = {
      id: 'mon-abc',
      name: 'Recon Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTP,
      status: MonitorStatus.UP,
      interval: 120,
      timeout: 15,
      retries: 2,
      retryInterval: 5,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 10,
      tags: ['tag1'],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    };

    const monitor = Monitor.reconstitute(fullProps);

    expect(monitor.id).toBe('mon-abc');
    expect(monitor.status).toBe(MonitorStatus.UP);
    expect(monitor.consecutiveUpCount).toBe(10);
    expect(monitor.createdAt).toBe(now);
  });
});

describe('Monitor aggregate — status transitions', () => {
  it('transitions UP → DOWN on check failure', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 5,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    monitor.recordCheckResult(false, 0, 'Connection refused');

    expect(monitor.status).toBe(MonitorStatus.DOWN);
    expect(monitor.consecutiveDownCount).toBe(1);
    expect(monitor.consecutiveUpCount).toBe(0);
  });

  it('transitions DOWN → UP on check success', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.DOWN,
      interval: 60,
      timeout: 30,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 3,
      consecutiveUpCount: 0,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    monitor.recordCheckResult(true, 200, 'OK');

    expect(monitor.status).toBe(MonitorStatus.UP);
    expect(monitor.consecutiveUpCount).toBe(1);
    expect(monitor.consecutiveDownCount).toBe(0);
  });

  it('records DEGRADED when response time exceeds 80% of timeout', () => {
    const now = new Date();
    const timeoutSeconds = 10; // 10s timeout → 10000ms → 80% = 8000ms
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: timeoutSeconds,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 5,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    // 80% of 10000ms = 8000ms, so 9000ms response time should trigger DEGRADED
    monitor.recordCheckResult(true, 9000, 'Slow response');

    expect(monitor.status).toBe(MonitorStatus.DEGRADED);
    expect(monitor.consecutiveUpCount).toBe(6);
  });

  it('tracks lastStatusChange when status changes', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 3,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    monitor.recordCheckResult(false, 0);

    expect(monitor.lastStatusChange).toBeInstanceOf(Date);
  });

  it('schedules nextCheckAt after interval on each check', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 3,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    const beforeCheck = Date.now();
    monitor.recordCheckResult(true, 100);
    const afterCheck = Date.now();

    // nextCheckAt should be ~60s from now
    expect(monitor.nextCheckAt!.getTime()).toBeGreaterThanOrEqual(beforeCheck + 59_000);
    expect(monitor.nextCheckAt!.getTime()).toBeLessThanOrEqual(afterCheck + 61_000);
  });
});

describe('Monitor aggregate — business methods', () => {
  function makeReconstituted(status: MonitorStatus) {
    const now = new Date();
    return Monitor.reconstitute({
      id: 'mon-biz',
      name: 'Biz Monitor',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status,
      interval: 60,
      timeout: 30,
      retries: 3,
      retryInterval: 10,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 0,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
  }

  it('isUp() returns true only when status is UP', () => {
    expect(makeReconstituted(MonitorStatus.UP).isUp()).toBe(true);
    expect(makeReconstituted(MonitorStatus.DOWN).isUp()).toBe(false);
    expect(makeReconstituted(MonitorStatus.DEGRADED).isUp()).toBe(false);
  });

  it('isDown() returns true only when status is DOWN', () => {
    expect(makeReconstituted(MonitorStatus.DOWN).isDown()).toBe(true);
    expect(makeReconstituted(MonitorStatus.UP).isDown()).toBe(false);
  });

  it('isDegraded() returns true only when status is DEGRADED', () => {
    expect(makeReconstituted(MonitorStatus.DEGRADED).isDegraded()).toBe(true);
    expect(makeReconstituted(MonitorStatus.UP).isDegraded()).toBe(false);
  });

  it('shouldCheck() returns true for active non-paused monitors', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 0,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    expect(monitor.shouldCheck()).toBe(true);
  });

  it('shouldCheck() returns false for paused monitors', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.PAUSED,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: true,
      isPaused: true,
      consecutiveDownCount: 0,
      consecutiveUpCount: 0,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    expect(monitor.shouldCheck()).toBe(false);
  });

  it('shouldNotify() triggers when consecutive down count reaches threshold', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.DOWN,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 3,
      consecutiveUpCount: 0,
      notificationConfig: { channels: ['ch-1'], alertAfterDownCount: 3 },
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    expect(monitor.shouldNotify()).toBe(true);
  });

  it('shouldNotify() returns false when threshold not reached', () => {
    const now = new Date();
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.DOWN,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 1,
      consecutiveUpCount: 0,
      notificationConfig: { channels: ['ch-1'], alertAfterDownCount: 3 },
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    expect(monitor.shouldNotify()).toBe(false);
  });

  it('getUptimePercentage() returns 0 when no stats available', () => {
    const monitor = makeReconstituted(MonitorStatus.UP);
    expect(monitor.getUptimePercentage('24h')).toBe(0);
  });

  it('getUptimePercentage() returns correct period value', () => {
    const now = new Date();
    const stats: UptimeStats = {
      uptime24h: 99.9,
      uptime7d: 99.5,
      uptime30d: 99.0,
      uptime90d: 98.5,
      avgResponseTime24h: 150,
      avgResponseTime7d: 155,
      totalChecks: 1000,
      successfulChecks: 999,
      failedChecks: 1,
    };
    const monitor = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: true,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 0,
      uptimeStats: stats,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    expect(monitor.getUptimePercentage('24h')).toBe(99.9);
    expect(monitor.getUptimePercentage('7d')).toBe(99.5);
    expect(monitor.getUptimePercentage('30d')).toBe(99.0);
    expect(monitor.getUptimePercentage('90d')).toBe(98.5);
  });
});

describe('Monitor aggregate — mutations', () => {
  function makeMonitor() {
    return Monitor.create(makeBaseProps());
  }

  it('pause() sets isPaused=true and status=PAUSED', () => {
    const m = makeMonitor();
    m.pause();
    expect(m.isPaused).toBe(true);
    expect(m.status).toBe(MonitorStatus.PAUSED);
    expect(m.nextCheckAt).toBeUndefined();
  });

  it('resume() clears pause and schedules immediate next check', () => {
    const m = makeMonitor();
    m.pause();
    const before = Date.now();
    m.resume();
    const after = Date.now();

    expect(m.isPaused).toBe(false);
    expect(m.status).toBe(MonitorStatus.PENDING);
    expect(m.nextCheckAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(m.nextCheckAt!.getTime()).toBeLessThanOrEqual(after + 5);
  });

  it('activate() sets isActive=true', () => {
    const now = new Date();
    const m = Monitor.reconstitute({
      id: 'mon-1',
      name: 'M',
      url: 'https://example.com',
      type: MonitorType.HTTPS,
      status: MonitorStatus.UP,
      interval: 60,
      timeout: 30,
      retries: 1,
      retryInterval: 5,
      isActive: false,
      isPaused: false,
      consecutiveDownCount: 0,
      consecutiveUpCount: 0,
      tags: [],
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });
    m.activate();
    expect(m.isActive).toBe(true);
  });

  it('update() changes mutable fields', () => {
    const m = makeMonitor();
    m.update({ name: 'Updated Name', interval: 120, timeout: 15 });
    expect(m.name).toBe('Updated Name');
    expect(m.interval).toBe(120);
    expect(m.timeout).toBe(15);
  });

  it('updateTags() replaces tags', () => {
    const m = makeMonitor();
    m.updateTags(['new-tag', 'other-tag']);
    expect(m.tags).toEqual(['new-tag', 'other-tag']);
  });

  it('toJSON() returns a complete snapshot of props', () => {
    const m = makeMonitor();
    const json = m.toJSON();
    expect(json.id).toBe(m.id);
    expect(json.name).toBe(m.name);
    expect(json.status).toBe(MonitorStatus.PENDING);
  });
});
