import { CreateK8sTopologySnapshotsTable1729000000010 } from './1729000000010-CreateK8sTopologySnapshotsTable';
import { CreateK8sTopologyNodesTable1729000000020 } from './1729000000020-CreateK8sTopologyNodesTable';
import { CreateK8sTopologyEdgesTable1729000000030 } from './1729000000030-CreateK8sTopologyEdgesTable';

export const KubernetesTopologyClickHouseMigrations = [
  CreateK8sTopologySnapshotsTable1729000000010,
  CreateK8sTopologyNodesTable1729000000020,
  CreateK8sTopologyEdgesTable1729000000030,
];

export const KubernetesTopologyClickHouseMigrationConfig = {
  moduleName: 'monitoring-kubernetes-topology',
  database: 'clickhouse' as const,
  migrations: KubernetesTopologyClickHouseMigrations,
};

export {
  CreateK8sTopologySnapshotsTable1729000000010,
  CreateK8sTopologyNodesTable1729000000020,
  CreateK8sTopologyEdgesTable1729000000030,
};
