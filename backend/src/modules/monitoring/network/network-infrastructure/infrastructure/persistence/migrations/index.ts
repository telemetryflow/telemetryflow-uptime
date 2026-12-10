import { MigrationInterface } from 'typeorm';
import { CreateNetworkProbesTable1726000000010 } from './postgres/1726000000010-CreateNetworkProbesTable';
import { CreateNetworkDeviceGroupsTable1726000000020 } from './postgres/1726000000020-CreateNetworkDeviceGroupsTable';
import { CreateNetworkSensorsTable1726000000030 } from './postgres/1726000000030-CreateNetworkSensorsTable';
import { CreateNetworkDeviceTemplatesTable1726000000040 } from './postgres/1726000000040-CreateNetworkDeviceTemplatesTable';
import { CreateNetworkDiscoveryJobsTable1726000000050 } from './postgres/1726000000050-CreateNetworkDiscoveryJobsTable';
import { AlterNetworkDiscoveryJobsAddDiscoveryColumns1726000000060 } from './postgres/1726000000060-AlterNetworkDiscoveryJobsAddDiscoveryColumns';
import { CreateNetworkDeviceAvailabilityTable1726000000070 } from './postgres/1726000000070-CreateNetworkDeviceAvailabilityTable';

export const NetworkInfrastructureMigrations: (new () => MigrationInterface)[] = [
  CreateNetworkProbesTable1726000000010,
  CreateNetworkDeviceGroupsTable1726000000020,
  CreateNetworkSensorsTable1726000000030,
  CreateNetworkDeviceTemplatesTable1726000000040,
  CreateNetworkDiscoveryJobsTable1726000000050,
  AlterNetworkDiscoveryJobsAddDiscoveryColumns1726000000060,
  CreateNetworkDeviceAvailabilityTable1726000000070,
];

export {
  CreateNetworkProbesTable1726000000010,
  CreateNetworkDeviceGroupsTable1726000000020,
  CreateNetworkSensorsTable1726000000030,
  CreateNetworkDeviceTemplatesTable1726000000040,
  CreateNetworkDiscoveryJobsTable1726000000050,
  AlterNetworkDiscoveryJobsAddDiscoveryColumns1726000000060,
  CreateNetworkDeviceAvailabilityTable1726000000070,
};
