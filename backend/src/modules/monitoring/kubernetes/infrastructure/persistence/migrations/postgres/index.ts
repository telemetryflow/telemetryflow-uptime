import { CreateK8sClustersTable1711000000011 } from "./1711000000011-CreateK8sClustersTable";
import { CreateK8sNodesTable1711000000012 } from "./1711000000012-CreateK8sNodesTable";
import { CreateK8sNamespacesTable1711000000013 } from "./1711000000013-CreateK8sNamespacesTable";
import { CreateK8sPodsTable1711000000014 } from "./1711000000014-CreateK8sPodsTable";
import { CreateK8sDeploymentsTable1711000000015 } from "./1711000000015-CreateK8sDeploymentsTable";
import { CreateK8sPVsTable1711000000016 } from "./1711000000016-CreateK8sPVsTable";
import { CreateK8sPVCsTable1711000000017 } from "./1711000000017-CreateK8sPVCsTable";
import { CreateK8sWorkloadsTable1711000000018 } from "./1711000000018-CreateK8sWorkloadsTable";
import { CreateK8sServicesTable1711000000019 } from "./1711000000019-CreateK8sServicesTable";
import { CreateK8sEventsTable1711000000020 } from "./1711000000020-CreateK8sEventsTable";
import { AddK8sNamespaceResourceQuota1711000000021 } from "./1711000000021-AddK8sNamespaceResourceQuota";
import { K8sSchemaFixes1711000000022 } from "./1711000000022-K8sSchemaFixes";
import { AddK8sForeignKeyConstraints1711000000023 } from "./1711000000023-AddK8sForeignKeyConstraints";
import { AddApiKeyIdToK8sClusters1711000000024 } from "./1711000000024-AddApiKeyIdToK8sClusters";
import { AddK8sServiceNetworkColumns1711000000025 } from "./1711000000025-AddK8sServiceNetworkColumns";
import { CreateK8sIngressesTable1711000000026 } from "./1711000000026-CreateK8sIngressesTable";
import { AddK8sDescribeColumns1711000000027 } from "./1711000000027-AddK8sDescribeColumns";
import { CreateK8sGatewaysTable1711000000040 } from "./1711000000040-CreateK8sGatewaysTable";
import { CreateK8sHttpRoutesTable1711000000041 } from "./1711000000041-CreateK8sHttpRoutesTable";
import { CreateK8sHelmReleasesTable1711000000042 } from "./1711000000042-CreateK8sHelmReleasesTable";
import { CreateK8sNetworkPoliciesTable1711000000043 } from "./1711000000043-CreateK8sNetworkPoliciesTable";

export const KubernetesPostgresMigrations = [
  CreateK8sClustersTable1711000000011,
  CreateK8sNodesTable1711000000012,
  CreateK8sNamespacesTable1711000000013,
  CreateK8sPodsTable1711000000014,
  CreateK8sDeploymentsTable1711000000015,
  CreateK8sPVsTable1711000000016,
  CreateK8sPVCsTable1711000000017,
  CreateK8sWorkloadsTable1711000000018,
  CreateK8sServicesTable1711000000019,
  CreateK8sEventsTable1711000000020,
  AddK8sNamespaceResourceQuota1711000000021,
  K8sSchemaFixes1711000000022,
  AddK8sForeignKeyConstraints1711000000023,
  AddApiKeyIdToK8sClusters1711000000024,
  AddK8sServiceNetworkColumns1711000000025,
  CreateK8sIngressesTable1711000000026,
  AddK8sDescribeColumns1711000000027,
  CreateK8sGatewaysTable1711000000040,
  CreateK8sHttpRoutesTable1711000000041,
  CreateK8sHelmReleasesTable1711000000042,
  CreateK8sNetworkPoliciesTable1711000000043,
];

export const KubernetesPostgresMigrationConfig = {
  moduleName: "monitoring-kubernetes",
  database: "postgres" as const,
  migrations: KubernetesPostgresMigrations,
};

export {
  CreateK8sClustersTable1711000000011,
  CreateK8sNodesTable1711000000012,
  CreateK8sNamespacesTable1711000000013,
  CreateK8sPodsTable1711000000014,
  CreateK8sDeploymentsTable1711000000015,
  CreateK8sPVsTable1711000000016,
  CreateK8sPVCsTable1711000000017,
  CreateK8sWorkloadsTable1711000000018,
  CreateK8sServicesTable1711000000019,
  CreateK8sEventsTable1711000000020,
  AddK8sNamespaceResourceQuota1711000000021,
  K8sSchemaFixes1711000000022,
  AddK8sForeignKeyConstraints1711000000023,
  AddApiKeyIdToK8sClusters1711000000024,
  AddK8sServiceNetworkColumns1711000000025,
  CreateK8sIngressesTable1711000000026,
  AddK8sDescribeColumns1711000000027,
  CreateK8sGatewaysTable1711000000040,
  CreateK8sHttpRoutesTable1711000000041,
  CreateK8sHelmReleasesTable1711000000042,
  CreateK8sNetworkPoliciesTable1711000000043,
};
