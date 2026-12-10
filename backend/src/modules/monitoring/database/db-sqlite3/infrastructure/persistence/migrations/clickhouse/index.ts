/**
 * DB SQLite3 Monitoring — ClickHouse Migrations Index
 */

import { CreateDbSqlite3Metrics1724010000010 } from "./1724010000010-CreateDbSqlite3Metrics";
import { CreateDbSqlite3Metrics1m1724010000011 } from "./1724010000011-CreateDbSqlite3Metrics1m";
import { CreateDbSqlite3Metrics1h1724010000012 } from "./1724010000012-CreateDbSqlite3Metrics1h";
import { CreateDbSqlite3Metrics1d1724010000013 } from "./1724010000013-CreateDbSqlite3Metrics1d";
import { CreateDbSqlite3Tables1724010000014 } from "./1724010000014-CreateDbSqlite3Tables";
import { CreateDbSqlite3Integrity1724010000015 } from "./1724010000015-CreateDbSqlite3Integrity";

export {
  CreateDbSqlite3Metrics1724010000010,
  CreateDbSqlite3Metrics1m1724010000011,
  CreateDbSqlite3Metrics1h1724010000012,
  CreateDbSqlite3Metrics1d1724010000013,
  CreateDbSqlite3Tables1724010000014,
  CreateDbSqlite3Integrity1724010000015,
};

/** Named array export for migration runner discovery */
export const DbSqlite3ClickHouseMigrations = [
  CreateDbSqlite3Metrics1724010000010,
  CreateDbSqlite3Metrics1m1724010000011,
  CreateDbSqlite3Metrics1h1724010000012,
  CreateDbSqlite3Metrics1d1724010000013,
  CreateDbSqlite3Tables1724010000014,
  CreateDbSqlite3Integrity1724010000015,
];
