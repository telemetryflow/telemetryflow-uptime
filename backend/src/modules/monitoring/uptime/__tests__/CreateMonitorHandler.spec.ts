import 'reflect-metadata';
import { CreateMonitorHandler } from '../application/handlers/CreateMonitor.handler';
import { CreateMonitorCommand } from '../application/commands';
import { Monitor, MonitorType, MonitorStatus, HttpMethod } from '../domain/aggregates/Monitor';
import { IMonitorRepository } from '../domain/repositories/IUptimeRepository';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeMockRepo(): jest.Mocked<IMonitorRepository> {
  return {
    save: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findByGroup: jest.fn(),
    findByStatus: jest.fn(),
    findByType: jest.fn(),
    findActive: jest.fn(),
    findDueForCheck: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  };
}

describe('CreateMonitorHandler', () => {
  let handler: CreateMonitorHandler;
  let mockRepo: jest.Mocked<IMonitorRepository>;

  beforeEach(() => {
    mockRepo = makeMockRepo();
    handler = new CreateMonitorHandler(mockRepo);
  });

  it('creates and saves an HTTPS monitor, returning a Monitor instance', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'TelemetryFlow Website',
      'https://telemetryflow.id',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
    );

    const result = await handler.execute(command);

    expect(result).toBeInstanceOf(Monitor);
    expect(result.name).toBe('TelemetryFlow Website');
    expect(result.url).toBe('https://telemetryflow.id');
    expect(result.type).toBe(MonitorType.HTTPS);
    expect(result.status).toBe(MonitorStatus.PENDING);
    expect(result.organizationId).toBe(ORG_ID);
    expect(result.id).toBeDefined();
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
    expect(mockRepo.save).toHaveBeenCalledWith(result);
  });

  it('sets default HTTP GET config for HTTP/HTTPS monitors when no httpConfig provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'HTTP Monitor',
      'http://example.com',
      MonitorType.HTTP,
    );

    const result = await handler.execute(command);

    expect(result.httpConfig?.method).toBe(HttpMethod.GET);
  });

  it('uses provided httpConfig method when supplied', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'POST Monitor',
      'https://api.example.com/health',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
      { method: HttpMethod.POST, body: '{}', acceptedStatusCodes: [200, 201] },
    );

    const result = await handler.execute(command);

    expect(result.httpConfig?.method).toBe(HttpMethod.POST);
    expect(result.httpConfig?.body).toBe('{}');
  });

  it('does not set httpConfig for TCP monitor type', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'TCP Monitor',
      'tcp://db.example.com:5432',
      MonitorType.TCP,
      undefined,
      120,
      30,
      3,
    );

    const result = await handler.execute(command);

    expect(result.httpConfig).toBeUndefined();
  });

  it('uses default interval (60) and timeout (30) when not provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'Minimal Monitor',
      'https://minimal.com',
    );

    const result = await handler.execute(command);

    expect(result.interval).toBe(60);
    expect(result.timeout).toBe(30);
  });

  it('stores SSL config when provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'SSL Monitor',
      'https://secure.example.com',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
      undefined,
      undefined,
      undefined,
      undefined,
      { expiryDaysWarning: 14 },
    );

    const result = await handler.execute(command);

    expect(result.sslConfig?.expiryDaysWarning).toBe(14);
  });

  it('stores notification config when channels provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'Notify Monitor',
      'https://example.com',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
      undefined,
      ['channel-1', 'channel-2'],
    );

    const result = await handler.execute(command);

    expect(result.notificationConfig?.channels).toEqual(['channel-1', 'channel-2']);
    expect(result.notificationConfig?.alertAfterDownCount).toBe(1);
    expect(result.notificationConfig?.notifyOnRecovery).toBe(true);
  });

  it('stores tags when provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'Tagged Monitor',
      'https://example.com',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
      undefined,
      undefined,
      ['production', 'critical'],
    );

    const result = await handler.execute(command);

    expect(result.tags).toEqual(['production', 'critical']);
  });

  it('stores groupId when provided', async () => {
    const command = new CreateMonitorCommand(
      ORG_ID,
      'Grouped Monitor',
      'https://example.com',
      MonitorType.HTTPS,
      undefined,
      60,
      30,
      3,
      undefined,
      undefined,
      undefined,
      'grp-001',
    );

    const result = await handler.execute(command);

    expect(result.groupId).toBe('grp-001');
  });

  it('throws propagated error when repository save fails', async () => {
    mockRepo.save.mockRejectedValue(new Error('DB connection failed'));

    const command = new CreateMonitorCommand(
      ORG_ID,
      'Failing Monitor',
      'https://example.com',
    );

    await expect(handler.execute(command)).rejects.toThrow('DB connection failed');
  });
});
