import { CreateK8sTrafficFlowsTable1730000000010 } from './1730000000010-CreateK8sTrafficFlowsTable';
import { CreateK8sTrafficFlows1mTable1730000000020 } from './1730000000020-CreateK8sTrafficFlows1mTable';
import { CreateK8sTrafficFlows1hTable1730000000030 } from './1730000000030-CreateK8sTrafficFlows1hTable';
import { CreateK8sTrafficDnsTable1730000000040 } from './1730000000040-CreateK8sTrafficDnsTable';
import { CreateK8sTrafficDropsTable1730000000050 } from './1730000000050-CreateK8sTrafficDropsTable';
import { AddNamespaceToTrafficRollups1730000000070 } from './1730000000070-AddNamespaceToTrafficRollups';

export const KubernetesTrafficClickHouseMigrations = [
  CreateK8sTrafficFlowsTable1730000000010,
  CreateK8sTrafficFlows1mTable1730000000020,
  CreateK8sTrafficFlows1hTable1730000000030,
  CreateK8sTrafficDnsTable1730000000040,
  CreateK8sTrafficDropsTable1730000000050,
  AddNamespaceToTrafficRollups1730000000070,
];

export const KubernetesTrafficClickHouseMigrationConfig = {
  moduleName: 'monitoring-kubernetes-traffic',
  database: 'clickhouse' as const,
  migrations: KubernetesTrafficClickHouseMigrations,
};

export {
  CreateK8sTrafficFlowsTable1730000000010,
  CreateK8sTrafficFlows1mTable1730000000020,
  CreateK8sTrafficFlows1hTable1730000000030,
  CreateK8sTrafficDnsTable1730000000040,
  CreateK8sTrafficDropsTable1730000000050,
};
