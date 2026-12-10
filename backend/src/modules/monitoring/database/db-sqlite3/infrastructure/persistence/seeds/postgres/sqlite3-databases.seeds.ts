import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";

/**
 * SQLite3 Database Monitoring — PostgreSQL Seeds
 *
 * Seeds 3 sample databases, 8-10 tables, and 5-6 indexes for demo data.
 */
export class Sqlite3DatabaseSeed extends BaseSeed {
  name = "sqlite3-databases";
  moduleName = "monitoring-db-sqlite3";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

    // ── Seed databases ────────────────────────────────────────────────────
    const databases = [
      {
        name: "app-config.db",
        file_path: "/var/data/sqlite/app-config.db",
        file_size: 45056000,
        journal_mode: "wal",
        page_count: 10998,
        page_size: 4096,
        utilization_pct: 82.5,
        status: "healthy",
        last_seen_at: new Date(),
        metadata: { version: "3.44.2", encoding: "UTF-8", collation: "BINARY" },
      },
      {
        name: "user-analytics.db",
        file_path: "/var/data/sqlite/user-analytics.db",
        file_size: 157286400,
        journal_mode: "wal",
        page_count: 38400,
        page_size: 4096,
        utilization_pct: 91.2,
        status: "healthy",
        last_seen_at: new Date(),
        metadata: { version: "3.44.2", encoding: "UTF-8", collation: "BINARY" },
      },
      {
        name: "session-cache.db",
        file_path: "/var/data/sqlite/session-cache.db",
        file_size: 8388608,
        journal_mode: "delete",
        page_count: 2048,
        page_size: 4096,
        utilization_pct: 67.8,
        status: "warning",
        last_seen_at: new Date(Date.now() - 300000),
        metadata: { version: "3.42.0", encoding: "UTF-8", collation: "NOCASE" },
      },
    ];

    for (const db of databases) {
      await this.insertIfNotExists(
        dataSource,
        "sqlite3_databases",
        {
          organization_id: DEFAULT_ORG_ID,
          name: db.name,
          file_path: db.file_path,
          file_size: db.file_size,
          journal_mode: db.journal_mode,
          page_count: db.page_count,
          page_size: db.page_size,
          utilization_pct: db.utilization_pct,
          status: db.status,
          last_seen_at: db.last_seen_at,
          metadata: db.metadata,
        },
        ["organization_id", "name"],
      );
    }

    this.logSuccess(`Seeded ${databases.length} SQLite3 databases`);

    // ── Seed tables catalog ───────────────────────────────────────────────
    const dbRecords = await dataSource.query(
      `SELECT id, name FROM "sqlite3_databases" WHERE organization_id = $1`,
      [DEFAULT_ORG_ID],
    );
    const dbMap = new Map(dbRecords.map((r: any) => [r.name, r.id]));

    const tables = [
      { db: "app-config.db", table_name: "app_settings", table_type: "table", row_count: 256, column_count: 5, index_count: 1, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME, category TEXT, is_encrypted INTEGER DEFAULT 0)" },
      { db: "app-config.db", table_name: "feature_flags", table_type: "table", row_count: 89, column_count: 6, index_count: 1, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE feature_flags (id INTEGER PRIMARY KEY, name TEXT UNIQUE, enabled INTEGER DEFAULT 1, description TEXT, created_at DATETIME, updated_at DATETIME)" },
      { db: "app-config.db", table_name: "audit_log", table_type: "table", row_count: 52480, column_count: 7, index_count: 2, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT, resource TEXT, user_id TEXT, timestamp DATETIME, old_value TEXT, new_value TEXT)" },
      { db: "user-analytics.db", table_name: "events", table_type: "table", row_count: 2450000, column_count: 8, index_count: 3, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_type TEXT, user_id TEXT, session_id TEXT, properties TEXT, timestamp DATETIME, platform TEXT, version TEXT)" },
      { db: "user-analytics.db", table_name: "users", table_type: "table", row_count: 125000, column_count: 6, index_count: 2, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, external_id TEXT UNIQUE, email TEXT, name TEXT, created_at DATETIME, last_seen_at DATETIME)" },
      { db: "user-analytics.db", table_name: "sessions", table_type: "table", row_count: 890000, column_count: 5, index_count: 2, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, started_at DATETIME, ended_at DATETIME, device TEXT)" },
      { db: "user-analytics.db", table_name: "page_views", table_type: "table", row_count: 4200000, column_count: 6, index_count: 2, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE page_views (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, url TEXT, referrer TEXT, timestamp DATETIME, duration_ms INTEGER)" },
      { db: "session-cache.db", table_name: "sessions", table_type: "table", row_count: 15000, column_count: 4, index_count: 1, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE sessions (id TEXT PRIMARY KEY, data TEXT, expires_at INTEGER, updated_at INTEGER)" },
      { db: "session-cache.db", table_name: "csrf_tokens", table_type: "table", row_count: 3200, column_count: 3, index_count: 1, without_rowid: false, strict_mode: false, sql_definition: "CREATE TABLE csrf_tokens (token TEXT PRIMARY KEY, session_id TEXT, created_at INTEGER)" },
    ];

    for (const tbl of tables) {
      const dbId = dbMap.get(tbl.db);
      if (!dbId) continue;

      await this.insertIfNotExists(
        dataSource,
        "sqlite3_tables_catalog",
        {
          database_id: dbId,
          table_name: tbl.table_name,
          table_type: tbl.table_type,
          row_count: tbl.row_count,
          column_count: tbl.column_count,
          index_count: tbl.index_count,
          without_rowid: tbl.without_rowid,
          strict_mode: tbl.strict_mode,
          sql_definition: tbl.sql_definition,
        },
        ["database_id", "table_name"],
      );
    }

    this.logSuccess(`Seeded ${tables.length} SQLite3 tables`);

    // ── Seed indexes catalog ──────────────────────────────────────────────
    const indexes = [
      { db: "app-config.db", index_name: "sqlite_autoindex_feature_flags_1", table_name: "feature_flags", is_unique: true, is_primary: false, columns: ["name"] },
      { db: "app-config.db", index_name: "idx_audit_log_timestamp", table_name: "audit_log", is_unique: false, is_primary: false, columns: ["timestamp"] },
      { db: "app-config.db", index_name: "idx_audit_log_user_id", table_name: "audit_log", is_unique: false, is_primary: false, columns: ["user_id"] },
      { db: "user-analytics.db", index_name: "idx_events_type_ts", table_name: "events", is_unique: false, is_primary: false, columns: ["event_type", "timestamp"] },
      { db: "user-analytics.db", index_name: "idx_events_user_id", table_name: "events", is_unique: false, is_primary: false, columns: ["user_id"] },
      { db: "user-analytics.db", index_name: "idx_sessions_user_id", table_name: "sessions", is_unique: false, is_primary: false, columns: ["user_id"] },
    ];

    for (const idx of indexes) {
      const dbId = dbMap.get(idx.db);
      if (!dbId) continue;

      await this.insertIfNotExists(
        dataSource,
        "sqlite3_indexes_catalog",
        {
          database_id: dbId,
          index_name: idx.index_name,
          table_name: idx.table_name,
          is_unique: idx.is_unique,
          is_primary: idx.is_primary,
          columns: idx.columns,
        },
        ["database_id", "index_name"],
      );
    }

    this.logSuccess(`Seeded ${indexes.length} SQLite3 indexes`);
  }
}
