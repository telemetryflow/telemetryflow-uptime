import { MigrationInterface } from "typeorm";
import { CreateNetworkMapTables1721000000001 } from "./1721000000001-CreateNetworkMapTables";
import { CreateNetworkMapTrafficTable1721000000002 } from "./1721000000002-CreateNetworkMapTrafficTable";
import { UpdateNetworkMapEnumsAndFields1721000000003 } from "./1721000000003-UpdateNetworkMapEnumsAndFields";
import { CreateNetworkMapPaths1721000000004 } from "./1721000000004-CreateNetworkMapPaths";
import { CreateSnmpDeviceConfig1721000000005 } from "./1721000000005-CreateSnmpDeviceConfig";
import { AddKubernetesFieldsToNetworkNodes1721000000006 } from "./1721000000006-AddKubernetesFieldsToNetworkNodes";
import { CreateNetworkTopologyEdges1721000000007 } from "./1721000000007-CreateNetworkTopologyEdges";

export const NetworkMapMigrations: (new () => MigrationInterface)[] = [
  CreateNetworkMapTables1721000000001,
  CreateNetworkMapTrafficTable1721000000002,
  UpdateNetworkMapEnumsAndFields1721000000003,
  CreateNetworkMapPaths1721000000004,
  CreateSnmpDeviceConfig1721000000005,
  AddKubernetesFieldsToNetworkNodes1721000000006,
  CreateNetworkTopologyEdges1721000000007,
];

export {
  CreateNetworkMapTables1721000000001,
  CreateNetworkMapTrafficTable1721000000002,
  UpdateNetworkMapEnumsAndFields1721000000003,
  CreateNetworkMapPaths1721000000004,
  CreateSnmpDeviceConfig1721000000005,
  AddKubernetesFieldsToNetworkNodes1721000000006,
  CreateNetworkTopologyEdges1721000000007,
};
