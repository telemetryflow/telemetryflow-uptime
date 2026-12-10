import { DbMysqlPostgresMigrations } from "./postgres";
import { DbMysqlClickHouseMigrations } from "./clickhouse";

export { DbMysqlPostgresMigrations, DbMysqlClickHouseMigrations };
export const DbMonitoringMySQLMigrations = [
  ...DbMysqlPostgresMigrations,
  ...DbMysqlClickHouseMigrations,
];
