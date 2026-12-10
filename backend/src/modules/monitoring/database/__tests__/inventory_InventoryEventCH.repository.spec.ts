/**
 * InventoryEventCH Repository — Unit Tests
 *
 * Validates:
 *  - insert() stores event data using ISO-8601 timestamps (no .replace('T',' ') mangling)
 *  - queryByInstance() uses parseDateTime64BestEffort for WHERE clause
 *  - insert() swallows ClickHouse errors without re-throwing (non-blocking design)
 *  - queryByInstance() maps rows to InventoryEvent domain shape
 */

// We construct the repository without NestJS module setup — its ClickHouse client
// is created in the constructor via createClient(), so we patch the import.

jest.mock('@clickhouse/client', () => ({
  createClient: jest.fn(() => mockClient),
}));

const mockJson = jest.fn();
const mockClient = {
  insert: jest.fn(),
  query: jest.fn().mockReturnValue({ json: mockJson }),
};

import { InventoryEventCHRepository } from '../db-inventory/infrastructure/persistence/repositories/InventoryEventCH.repository';
import type { InventoryEvent } from '../db-inventory/domain/repositories/IInventoryEventRepository';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const WS_ID = 'w0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = 'i0000000-0000-0000-0000-000000000099';

function makeEvent(overrides: Partial<InventoryEvent> = {}): InventoryEvent {
  return {
    timestamp: new Date('2026-07-01T12:00:00.000Z'),
    eventType: 'REGISTERED',
    instanceId: INSTANCE_ID,
    instanceType: 'postgresql',
    instanceName: 'prod-db',
    actor: 'system',
    oldValue: undefined,
    newValue: undefined,
    details: undefined,
    organizationId: ORG_ID,
    workspaceId: WS_ID,
    ...overrides,
  };
}

describe('InventoryEventCHRepository', () => {
  let repo: InventoryEventCHRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    repo = new InventoryEventCHRepository();
  });

  // -------------------------------------------------------------------------
  // insert()
  // -------------------------------------------------------------------------

  describe('insert()', () => {
    it('calls client.insert with ISO timestamp (no T/Z replacement)', async () => {
      mockClient.insert.mockResolvedValue(undefined);
      const event = makeEvent();

      await repo.insert(event);

      expect(mockClient.insert).toHaveBeenCalledTimes(1);
      const call = mockClient.insert.mock.calls[0][0];
      const value = call.values[0];

      // CRITICAL: timestamp must be ISO string, not "2026-07-01 12:00:00.000"
      expect(value.timestamp).toBe('2026-07-01T12:00:00.000Z');
      expect(value.timestamp).not.toContain(' ');

      expect(value.event_type).toBe('REGISTERED');
      expect(value.instance_id).toBe(INSTANCE_ID);
      expect(value.organization_id).toBe(ORG_ID);
    });

    it('uses db_inventory_events table with database prefix', async () => {
      mockClient.insert.mockResolvedValue(undefined);

      await repo.insert(makeEvent());

      const call = mockClient.insert.mock.calls[0][0];
      expect(call.table).toMatch(/db_inventory_events/);
    });

    it('does NOT throw when ClickHouse insert fails', async () => {
      mockClient.insert.mockRejectedValue(new Error('ClickHouse timeout'));

      // Should resolve, not reject — missing table must not block core writes
      await expect(repo.insert(makeEvent())).resolves.toBeUndefined();
    });

    it('stores empty string for undefined oldValue and newValue', async () => {
      mockClient.insert.mockResolvedValue(undefined);

      await repo.insert(makeEvent({ oldValue: undefined, newValue: undefined }));

      const call = mockClient.insert.mock.calls[0][0];
      const value = call.values[0];
      expect(value.old_value).toBe('');
      expect(value.new_value).toBe('');
    });
  });

  // -------------------------------------------------------------------------
  // queryByInstance()
  // -------------------------------------------------------------------------

  describe('queryByInstance()', () => {
    const from = new Date('2026-01-01T00:00:00.000Z');
    const to = new Date('2026-01-02T00:00:00.000Z');

    it('passes ISO strings to query params (no T/Z replacement)', async () => {
      mockJson.mockResolvedValue([]);

      await repo.queryByInstance(INSTANCE_ID, from, to);

      expect(mockClient.query).toHaveBeenCalledTimes(1);
      const call = mockClient.query.mock.calls[0][0];

      expect(call.query_params.from).toBe(from.toISOString());
      expect(call.query_params.to).toBe(to.toISOString());

      // Params must not contain space-formatted datetimes
      expect(call.query_params.from).not.toContain(' ');
      expect(call.query_params.to).not.toContain(' ');
    });

    it('uses parseDateTime64BestEffort in WHERE clause', async () => {
      mockJson.mockResolvedValue([]);

      await repo.queryByInstance(INSTANCE_ID, from, to);

      const call = mockClient.query.mock.calls[0][0];
      expect(call.query).toContain('parseDateTime64BestEffort({from:String}, 3)');
      expect(call.query).toContain('parseDateTime64BestEffort({to:String}, 3)');
    });

    it('maps returned rows to InventoryEvent domain objects', async () => {
      const row = {
        timestamp: '2026-07-01 12:00:00.000',
        event_type: 'DEREGISTERED',
        instance_id: INSTANCE_ID,
        instance_type: 'mysql',
        instance_name: 'old-db',
        actor: 'admin',
        old_value: 'active',
        new_value: 'removed',
        details: 'cleanup',
        organization_id: ORG_ID,
        workspace_id: WS_ID,
      };
      mockJson.mockResolvedValue([row]);

      const events = await repo.queryByInstance(INSTANCE_ID, from, to);

      expect(events).toHaveLength(1);
      expect(events[0].eventType).toBe('DEREGISTERED');
      expect(events[0].instanceType).toBe('mysql');
      expect(events[0].organizationId).toBe(ORG_ID);
      expect(events[0].timestamp).toBeInstanceOf(Date);
    });

    it('returns empty array when no rows found', async () => {
      mockJson.mockResolvedValue([]);

      const events = await repo.queryByInstance(INSTANCE_ID, from, to);

      expect(events).toEqual([]);
    });
  });
});
