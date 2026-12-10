import { MigrationInterface } from 'typeorm';
import { CreateDashboardTables1710000000002 } from './1710000000002-CreateDashboardTables';
import { AddExportTokenToDashboards1710000000003 } from './1710000000003-AddExportTokenToDashboards';
import { CreateSharedGraphs1710000000004 } from './1710000000004-CreateSharedGraphs';

export const DashboardMigrations: (new () => MigrationInterface)[] = [
  CreateDashboardTables1710000000002,
  AddExportTokenToDashboards1710000000003,
  CreateSharedGraphs1710000000004,
];

export {
  CreateDashboardTables1710000000002,
  AddExportTokenToDashboards1710000000003,
  CreateSharedGraphs1710000000004,
};
