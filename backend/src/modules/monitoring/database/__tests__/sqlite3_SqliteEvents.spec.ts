import { SqlitePragmaChangedEvent } from '../db-sqlite3/domain/events/SqlitePragmaChanged.event';
import { SqliteIntegrityFailedEvent } from '../db-sqlite3/domain/events/SqliteIntegrityFailed.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('SqlitePragmaChangedEvent', () => {
  it('should set all properties', () => {
    const event = new SqlitePragmaChangedEvent('db-1', 'journal_mode', 'DELETE', 'WAL', SEED_ORG_ID);
    expect(event.databaseId).toBe('db-1');
    expect(event.pragmaName).toBe('journal_mode');
    expect(event.oldValue).toBe('DELETE');
    expect(event.newValue).toBe('WAL');
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('SqliteIntegrityFailedEvent', () => {
  it('should set all properties', () => {
    const event = new SqliteIntegrityFailedEvent('db-1', 'full_integrity', ' corruption detected', SEED_ORG_ID);
    expect(event.databaseId).toBe('db-1');
    expect(event.checkType).toBe('full_integrity');
    expect(event.message).toBe(' corruption detected');
    expect(event.organizationId).toBe(SEED_ORG_ID);
  });
});
