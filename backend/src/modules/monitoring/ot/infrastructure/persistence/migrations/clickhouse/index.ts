import { CreateOtTagValuesTable1728000000050 } from './1728000000050-CreateOtTagValuesTable';
import { CreateOtTagValuesRollups1728000000060 } from './1728000000060-CreateOtTagValuesRollups';
import { CreateOtAlarmsTable1728000000070 } from './1728000000070-CreateOtAlarmsTable';

export const OtClickHouseMigrations = [
  CreateOtTagValuesTable1728000000050,
  CreateOtTagValuesRollups1728000000060,
  CreateOtAlarmsTable1728000000070,
];

export const OtClickHouseMigrationConfig = {
  moduleName: 'monitoring-ot',
  database: 'clickhouse' as const,
  migrations: OtClickHouseMigrations,
};

export {
  CreateOtTagValuesTable1728000000050,
  CreateOtTagValuesRollups1728000000060,
  CreateOtAlarmsTable1728000000070,
};
