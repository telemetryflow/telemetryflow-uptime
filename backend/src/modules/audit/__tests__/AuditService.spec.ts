import {
  AuditService,
  AuditEventType,
  AuditEventResult,
  CreateAuditLogOptions,
} from '../audit.service';

// ── mock types ────────────────────────────────────────────────────────────────

interface MockClickHouseClient {
  insert: jest.Mock;
  query: jest.Mock;
}

interface MockClickHouseService {
  getClient: jest.Mock;
  qualifyTable: jest.Mock;
  insertAuditLogsToMainLogs: jest.Mock;
}

interface MockLoggerService {
  log: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
  debug: jest.Mock;
}

// ── factories ─────────────────────────────────────────────────────────────────

function makeClickHouseClient(overrides: Partial<MockClickHouseClient> = {}): MockClickHouseClient {
  const queryResult = {
    json: jest.fn().mockResolvedValue([]),
  };
  return {
    insert: jest.fn().mockResolvedValue(undefined),
    query: jest.fn().mockResolvedValue(queryResult),
    ...overrides,
  };
}

function makeClickHouseService(client: MockClickHouseClient): MockClickHouseService {
  return {
    getClient: jest.fn().mockReturnValue(client),
    qualifyTable: jest.fn((t: string) => t),
    insertAuditLogsToMainLogs: jest.fn().mockResolvedValue(undefined),
  };
}

function makeLoggerService(): MockLoggerService {
  return {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
}

function makeService(
  chClient?: MockClickHouseClient,
  overrideLogger?: MockLoggerService,
): {
  service: AuditService;
  client: MockClickHouseClient;
  chService: MockClickHouseService;
  logger: MockLoggerService;
} {
  const client = chClient ?? makeClickHouseClient();
  const chService = makeClickHouseService(client);
  const logger = overrideLogger ?? makeLoggerService();

  const service = new AuditService(
    logger as unknown as import('../../../logger/logger.service').LoggerService,
    chService as unknown as import('@/shared/clickhouse/clickhouse.service').ClickHouseService,
  );
  return { service, client, chService, logger };
}

const BASE_LOG_OPTIONS: CreateAuditLogOptions = {
  eventType: AuditEventType.AUTH,
  action: 'login',
  result: AuditEventResult.SUCCESS,
  userId: 'user-uuid-1',
  userEmail: 'user@example.com',
  resource: 'auth',
};

// ── tests ─────────────────────────────────────────────────────────────────────

describe('AuditService', () => {

  // ── log() ────────────────────────────────────────────────────────────────────

  describe('log()', () => {
    it('should call clickhouseService.getClient().insert() with audit_logs table', async () => {
      const { service, client } = makeService();

      await service.log(BASE_LOG_OPTIONS);

      expect(client.insert).toHaveBeenCalledTimes(1);
      const insertCall = client.insert.mock.calls[0][0];
      expect(insertCall.table).toBe('audit_logs');
      expect(insertCall.format).toBe('JSONEachRow');
    });

    it('should insert a row with the correct event_type', async () => {
      const { service, client } = makeService();

      await service.log({ ...BASE_LOG_OPTIONS, eventType: AuditEventType.AUTHZ });

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.event_type).toBe('AUTHZ');
    });

    it('should insert a row with the correct result', async () => {
      const { service, client } = makeService();

      await service.log({ ...BASE_LOG_OPTIONS, result: AuditEventResult.FAILURE });

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.result).toBe('FAILURE');
    });

    it('should insert a row with the correct action', async () => {
      const { service, client } = makeService();

      await service.log({ ...BASE_LOG_OPTIONS, action: 'delete user' });

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.action).toBe('delete user');
    });

    it('should insert a row with userId and userEmail', async () => {
      const { service, client } = makeService();

      await service.log(BASE_LOG_OPTIONS);

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.user_id).toBe('user-uuid-1');
      expect(row.user_email).toBe('user@example.com');
    });

    it('should insert a row with a non-empty UUID id', async () => {
      const { service, client } = makeService();

      await service.log(BASE_LOG_OPTIONS);

      const row = client.insert.mock.calls[0][0].values[0];
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      expect(row.id).toMatch(UUID_REGEX);
    });

    it('should use organizationId from options when provided', async () => {
      const { service, client } = makeService();

      await service.log({ ...BASE_LOG_OPTIONS, organizationId: 'org-xyz' });

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.organization_id).toBe('org-xyz');
    });

    it('should default optional string fields to empty string when not provided', async () => {
      const { service, client } = makeService();
      const minimalOptions: CreateAuditLogOptions = {
        eventType: AuditEventType.SYSTEM,
        action: 'startup',
        result: AuditEventResult.SUCCESS,
      };

      await service.log(minimalOptions);

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.user_id).toBe('');
      expect(row.user_email).toBe('');
      expect(row.organization_id).toBe('');
    });

    it('should fall back to in-memory buffer when ClickHouse insert throws', async () => {
      const failingClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('ClickHouse unavailable')),
        query: jest.fn().mockRejectedValue(new Error('ClickHouse unavailable')),
      });
      const { service } = makeService(failingClient);

      await service.log(BASE_LOG_OPTIONS);

      // After fallback, memory query should return the entry
      const results = await service.query({ limit: 10, offset: 0 });
      expect(results).toHaveLength(1);
    });

    it('does NOT mirror audit logs into the main logs table (mirroring was intentionally removed)', async () => {
      const { service, chService } = makeService();

      await service.log(BASE_LOG_OPTIONS);

      // The audit→main-logs mirror was removed so audit entries are not
      // duplicated into the main logs table (CLICKHOUSE_LOGS_ENABLED posture).
      // insertAuditLogsToMainLogs still exists on the ClickHouse service but is
      // no longer invoked by AuditService.log.
      expect(chService.insertAuditLogsToMainLogs).not.toHaveBeenCalled();
    });
  });

  // ── logAuth() / logAuthz() / logData() / logSystem() ─────────────────────────

  describe('logAuth()', () => {
    it('should delegate to log() with AuditEventType.AUTH', async () => {
      const { service, client } = makeService();

      await service.logAuth('login', AuditEventResult.SUCCESS, { userId: 'u-1' });

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.event_type).toBe('AUTH');
      expect(row.action).toBe('login');
    });
  });

  describe('logAuthz()', () => {
    it('should delegate to log() with AuditEventType.AUTHZ', async () => {
      const { service, client } = makeService();

      await service.logAuthz('assign role', AuditEventResult.SUCCESS);

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.event_type).toBe('AUTHZ');
    });
  });

  describe('logData()', () => {
    it('should delegate to log() with AuditEventType.DATA', async () => {
      const { service, client } = makeService();

      await service.logData('export metrics', AuditEventResult.SUCCESS);

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.event_type).toBe('DATA');
    });
  });

  describe('logSystem()', () => {
    it('should delegate to log() with AuditEventType.SYSTEM', async () => {
      const { service, client } = makeService();

      await service.logSystem('service restart', AuditEventResult.SUCCESS);

      const row = client.insert.mock.calls[0][0].values[0];
      expect(row.event_type).toBe('SYSTEM');
    });
  });

  // ── query() ──────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should call clickhouseService.getClient().query() when ClickHouse is available', async () => {
      const { service, client } = makeService();

      await service.query({ limit: 20, offset: 0 });

      expect(client.query).toHaveBeenCalledTimes(1);
    });

    it('should fall back to in-memory results when ClickHouse query throws', async () => {
      // Prime memory buffer with one entry via a failed insert
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('insert fail')),
        query: jest.fn().mockRejectedValue(new Error('query fail')),
      });
      const { service } = makeService(badClient);

      await service.log(BASE_LOG_OPTIONS);
      const results = await service.query({ limit: 10, offset: 0 });

      expect(results).toHaveLength(1);
    });

    it('should apply userId filter when querying in-memory', async () => {
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('fail')),
        query: jest.fn().mockRejectedValue(new Error('fail')),
      });
      const { service } = makeService(badClient);

      await service.log({ ...BASE_LOG_OPTIONS, userId: 'alice' });
      await service.log({ ...BASE_LOG_OPTIONS, userId: 'bob' });

      const results = await service.query({ userId: 'alice', limit: 10, offset: 0 });
      expect(results).toHaveLength(1);
    });
  });

  // ── countFiltered() ──────────────────────────────────────────────────────────

  describe('countFiltered()', () => {
    it('should return count from memory when ClickHouse query throws and no filters applied', async () => {
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('fail')),
        query: jest.fn().mockRejectedValue(new Error('fail')),
      });
      const { service } = makeService(badClient);

      await service.log(BASE_LOG_OPTIONS);
      await service.log(BASE_LOG_OPTIONS);
      const result = await service.count();

      expect(result.count).toBe(2);
    });
  });

  // ── memory buffer behaviour ───────────────────────────────────────────────────

  describe('memory buffer', () => {
    it('should store entries in memory when ClickHouse is unavailable', async () => {
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('fail')),
        query: jest.fn().mockRejectedValue(new Error('fail')),
      });
      const { service } = makeService(badClient);

      await service.log(BASE_LOG_OPTIONS);
      await service.log({ ...BASE_LOG_OPTIONS, action: 'logout' });

      const results = await service.query({ limit: 10, offset: 0 });
      expect(results.length).toBe(2);
    });

    it('should filter by action when querying memory buffer', async () => {
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('fail')),
        query: jest.fn().mockRejectedValue(new Error('fail')),
      });
      const { service } = makeService(badClient);

      await service.log({ ...BASE_LOG_OPTIONS, action: 'login' });
      await service.log({ ...BASE_LOG_OPTIONS, action: 'logout' });

      const results = await service.query({ action: 'login', limit: 10, offset: 0 });
      expect(results).toHaveLength(1);
    });

    it('should filter by result when querying memory buffer', async () => {
      const badClient = makeClickHouseClient({
        insert: jest.fn().mockRejectedValue(new Error('fail')),
        query: jest.fn().mockRejectedValue(new Error('fail')),
      });
      const { service } = makeService(badClient);

      await service.log({ ...BASE_LOG_OPTIONS, result: AuditEventResult.SUCCESS });
      await service.log({ ...BASE_LOG_OPTIONS, result: AuditEventResult.FAILURE });

      const results = await service.query({ result: 'FAILURE', limit: 10, offset: 0 });
      expect(results).toHaveLength(1);
    });
  });
});
