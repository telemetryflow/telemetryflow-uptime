import { MigrationInterface } from 'typeorm';
import { CreateDatabaseInstancesTable1724100000001 } from './postgres/1724100000001-CreateDatabaseInstancesTable';
import { CreateDatabaseInstanceTagsTable1724100000002 } from './postgres/1724100000002-CreateDatabaseInstanceTagsTable';
import { CreateDatabaseMonitoringRulesTable1724100000003 } from './postgres/1724100000003-CreateDatabaseMonitoringRulesTable';
import { EnablePgStatStatements1724100000004 } from './postgres/1724100000004-EnablePgStatStatements';
import { CreateDbInventoryEventsTable1724100000010 } from './clickhouse/1724100000010-CreateDbInventoryEventsTable';
import { CreateQanQueryLogView1724100000011 } from './clickhouse/1724100000011-CreateQanQueryLogView';

export const DbInventoryPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateDatabaseInstancesTable1724100000001,
  CreateDatabaseInstanceTagsTable1724100000002,
  CreateDatabaseMonitoringRulesTable1724100000003,
  EnablePgStatStatements1724100000004,
];

export const DbInventoryClickHouseMigrations = [
  CreateDbInventoryEventsTable1724100000010,
  CreateQanQueryLogView1724100000011,
];

export {
  CreateDatabaseInstancesTable1724100000001,
  CreateDatabaseInstanceTagsTable1724100000002,
  CreateDatabaseMonitoringRulesTable1724100000003,
  EnablePgStatStatements1724100000004,
  CreateDbInventoryEventsTable1724100000010,
  CreateQanQueryLogView1724100000011,
};
