import { Sqlite3Database, RegisterSqlite3DatabaseProps } from '../db-sqlite3/domain/entities/sqlite3-database.entity';
import { Sqlite3IndexCatalog } from '../db-sqlite3/domain/entities/sqlite3-index-catalog.entity';
import { Sqlite3TableCatalog } from '../db-sqlite3/domain/entities/sqlite3-table-catalog.entity';
import { Sqlite3InstanceStatus } from '../db-sqlite3/domain/value-objects/InstanceStatus';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('Sqlite3Database Entity', () => {
  const baseProps: RegisterSqlite3DatabaseProps = {
    id: 'db-1',
    name: 'test.sqlite',
    filePath: '/data/test.sqlite',
    organizationId: ORG_ID,
  };

  it('register creates database with defaults', () => {
    const db = Sqlite3Database.register(baseProps);
    expect(db.id).toBe('db-1');
    expect(db.name).toBe('test.sqlite');
    expect(db.filePath).toBe('/data/test.sqlite');
    expect(db.organizationId).toBe(ORG_ID);
    expect(db.fileSize).toBe(0);
    expect(db.journalMode).toBe('wal');
    expect(db.pageCount).toBe(0);
    expect(db.pageSize).toBe(4096);
    expect(db.utilizationPct).toBe(0);
    expect(db.status).toBe(Sqlite3InstanceStatus.UNKNOWN);
    expect(db.metadata).toEqual({});
    expect(db.createdAt).toBeInstanceOf(Date);
    const events = db.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toHaveProperty('databaseId', 'db-1');
    expect(events[0]).toHaveProperty('name', 'test.sqlite');
    expect(events[0]).toHaveProperty('organizationId', ORG_ID);
  });

  it('register with all optional props', () => {
    const db = Sqlite3Database.register({
      ...baseProps,
      workspaceId: 'ws-1',
      fileSize: 1024000,
      journalMode: 'delete',
      pageCount: 250,
      pageSize: 4096,
      utilizationPct: 75,
      metadata: { version: 3 },
    });
    expect(db.workspaceId).toBe('ws-1');
    expect(db.fileSize).toBe(1024000);
    expect(db.journalMode).toBe('delete');
    expect(db.pageCount).toBe(250);
    expect(db.utilizationPct).toBe(75);
  });

  it('updateStats', () => {
    const db = Sqlite3Database.register(baseProps);
    db.updateStats({
      fileSize: 2048,
      journalMode: 'truncate',
      pageCount: 500,
      pageSize: 8192,
      utilizationPct: 90,
      metadata: { updated: true },
    });
    expect(db.fileSize).toBe(2048);
    expect(db.journalMode).toBe('truncate');
    expect(db.pageCount).toBe(500);
    expect(db.pageSize).toBe(8192);
    expect(db.utilizationPct).toBe(90);
  });

  it('markHealthy', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markHealthy();
    expect(db.status).toBe(Sqlite3InstanceStatus.HEALTHY);
    expect(db.lastSeenAt).toBeInstanceOf(Date);
  });

  it('markWarning', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markWarning();
    expect(db.status).toBe(Sqlite3InstanceStatus.WARNING);
  });

  it('markCritical', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markCritical();
    expect(db.status).toBe(Sqlite3InstanceStatus.CRITICAL);
  });

  it('markStale when lastSeenAt is old', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markHealthy();
    db.lastSeenAt = new Date(Date.now() - 600000);
    db.clearDomainEvents();
    db.markStale(300000);
    expect(db.status).toBe(Sqlite3InstanceStatus.UNKNOWN);
    expect(db.getDomainEvents()).toHaveLength(1);
  });

  it('markStale does nothing when recently seen', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markHealthy();
    db.clearDomainEvents();
    db.markStale(300000);
    expect(db.getDomainEvents()).toHaveLength(0);
  });

  it('markStale does nothing when never seen', () => {
    const db = Sqlite3Database.register(baseProps);
    db.markStale();
    expect(db.status).toBe(Sqlite3InstanceStatus.UNKNOWN);
  });

  it('clearDomainEvents', () => {
    const db = Sqlite3Database.register(baseProps);
    db.clearDomainEvents();
    expect(db.getDomainEvents()).toHaveLength(0);
  });
});

describe('Sqlite3IndexCatalog Entity', () => {
  it('create with defaults', () => {
    const idx = Sqlite3IndexCatalog.create({
      id: 'idx-1',
      databaseId: 'db-1',
      indexName: 'idx_users_email',
      tableName: 'users',
    });
    expect(idx.id).toBe('idx-1');
    expect(idx.indexName).toBe('idx_users_email');
    expect(idx.tableName).toBe('users');
    expect(idx.isUnique).toBe(false);
    expect(idx.isPrimary).toBe(false);
    expect(idx.columns).toEqual([]);
    expect(idx.sqlDefinition).toBeNull();
  });

  it('create with all props', () => {
    const idx = Sqlite3IndexCatalog.create({
      id: 'idx-2',
      databaseId: 'db-1',
      indexName: 'pk_users',
      tableName: 'users',
      isUnique: true,
      isPrimary: true,
      columns: ['id'],
      sqlDefinition: 'CREATE UNIQUE INDEX pk_users ON users(id)',
    });
    expect(idx.isUnique).toBe(true);
    expect(idx.isPrimary).toBe(true);
    expect(idx.columns).toEqual(['id']);
    expect(idx.sqlDefinition).toBe('CREATE UNIQUE INDEX pk_users ON users(id)');
  });
});

describe('Sqlite3TableCatalog Entity', () => {
  it('create with defaults', () => {
    const tbl = Sqlite3TableCatalog.create({
      id: 'tbl-1',
      databaseId: 'db-1',
      tableName: 'users',
    });
    expect(tbl.id).toBe('tbl-1');
    expect(tbl.tableName).toBe('users');
    expect(tbl.tableType).toBe('table');
    expect(tbl.sqlDefinition).toBeNull();
    expect(tbl.rowCount).toBe(0);
    expect(tbl.columnCount).toBe(0);
    expect(tbl.indexCount).toBe(0);
    expect(tbl.withoutRowid).toBe(false);
    expect(tbl.strictMode).toBe(false);
  });

  it('create with all props', () => {
    const tbl = Sqlite3TableCatalog.create({
      id: 'tbl-2',
      databaseId: 'db-1',
      tableName: 'config',
      tableType: 'view',
      sqlDefinition: 'CREATE VIEW config AS SELECT * FROM settings',
      rowCount: 10,
      columnCount: 5,
      indexCount: 2,
      withoutRowid: true,
      strictMode: true,
    });
    expect(tbl.tableType).toBe('view');
    expect(tbl.rowCount).toBe(10);
    expect(tbl.withoutRowid).toBe(true);
    expect(tbl.strictMode).toBe(true);
  });
});

describe('Sqlite3 Events Index', () => {
  it('exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.SqliteDatabaseDiscoveredEvent).toBeDefined();
    expect(events.SqliteDatabaseStaleEvent).toBeDefined();
    expect(events.SqliteIntegrityFailedEvent).toBeDefined();
    expect(events.SqlitePragmaChangedEvent).toBeDefined();
  });
});

describe('ISqlite3DatabaseRepository', () => {
  it('exports the interface symbol', () => {
    const repo = require('../domain/repositories/ISqlite3DatabaseRepository');
    expect(repo.SQLITE3_DATABASE_REPOSITORY).toBeDefined();
  });
});

describe('Sqlite3InstanceStatus Enum', () => {
  it('has all statuses', () => {
    expect(Sqlite3InstanceStatus.HEALTHY).toBe('healthy');
    expect(Sqlite3InstanceStatus.WARNING).toBe('warning');
    expect(Sqlite3InstanceStatus.CRITICAL).toBe('critical');
    expect(Sqlite3InstanceStatus.UNKNOWN).toBe('unknown');
  });
});
