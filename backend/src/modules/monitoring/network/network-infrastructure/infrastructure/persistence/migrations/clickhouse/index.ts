import { CreateNetworkSensorReadingsTable1726000000010 } from './1726000000010-CreateNetworkSensorReadingsTable';
import { CreateNetworkSensorReadingsRollups1726000000020 } from './1726000000020-CreateNetworkSensorReadingsRollups';

export const NetworkInfrastructureClickHouseMigrations = [
  CreateNetworkSensorReadingsTable1726000000010,
  CreateNetworkSensorReadingsRollups1726000000020,
];

export const NetworkInfrastructureClickHouseMigrationConfig = {
  moduleName: 'monitoring-network-infrastructure',
  database: 'clickhouse' as const,
  migrations: NetworkInfrastructureClickHouseMigrations,
};

export { CreateNetworkSensorReadingsTable1726000000010 };
export { CreateNetworkSensorReadingsRollups1726000000020 };
