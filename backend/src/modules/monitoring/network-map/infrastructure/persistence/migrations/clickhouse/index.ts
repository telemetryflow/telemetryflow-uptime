/**
 * Network Map Module ClickHouse Migrations Index
 *
 * Exports all Network Map ClickHouse migrations in execution order.
 * Timestamp range: 1721500000001 - 1721599999999
 */

import { CreateNetworkMapTables1721500000010 } from "./1721500000010-CreateNetworkMapTables";
import { AddNetworkMapIntervalViews1721500000011 } from "./1721500000011-AddNetworkMapIntervalViews";
import { CreateNetworkMapFlowsAndDns1721500000012 } from "./1721500000012-CreateNetworkMapFlowsAndDns";
import { CreateK8sNetworkFlows1721500000013 } from "./1721500000013-CreateK8sNetworkFlows";
import { CreateNetworkInterfaceMetrics1721500000014 } from "./1721500000014-CreateNetworkInterfaceMetrics";

export const NetworkMapClickHouseMigrations = [
  CreateNetworkMapTables1721500000010,
  AddNetworkMapIntervalViews1721500000011,
  CreateNetworkMapFlowsAndDns1721500000012,
  CreateK8sNetworkFlows1721500000013,
  CreateNetworkInterfaceMetrics1721500000014,
];

export const NetworkMapClickHouseMigrationConfig = {
  moduleName: "monitoring-network-map",
  database: "clickhouse" as const,
  migrations: NetworkMapClickHouseMigrations,
};

export { CreateNetworkMapTables1721500000010 };
export { AddNetworkMapIntervalViews1721500000011 };
export { CreateNetworkMapFlowsAndDns1721500000012 };
export { CreateK8sNetworkFlows1721500000013 };
export { CreateNetworkInterfaceMetrics1721500000014 };
