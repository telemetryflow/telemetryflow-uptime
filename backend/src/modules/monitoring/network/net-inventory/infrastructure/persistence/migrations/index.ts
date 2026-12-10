import { MigrationInterface } from 'typeorm';
import { CreateNetworkDevicesTable1721600000010 } from './postgres/1721600000010-CreateNetworkDevicesTable';
import { CreateNetworkDeviceTagsTable1721600000020 } from './postgres/1721600000020-CreateNetworkDeviceTagsTable';
import { CreateNetworkMonitoringRulesTable1721600000030 } from './postgres/1721600000030-CreateNetworkMonitoringRulesTable';

export const NetInventoryMigrations: (new () => MigrationInterface)[] = [
  CreateNetworkDevicesTable1721600000010,
  CreateNetworkDeviceTagsTable1721600000020,
  CreateNetworkMonitoringRulesTable1721600000030,
];

export {
  CreateNetworkDevicesTable1721600000010,
  CreateNetworkDeviceTagsTable1721600000020,
  CreateNetworkMonitoringRulesTable1721600000030,
};
