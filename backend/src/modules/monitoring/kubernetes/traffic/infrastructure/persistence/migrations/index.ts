import { MigrationInterface } from 'typeorm';
import { CreateK8sTrafficSourcesTable1730000000060 } from './postgres/1730000000060-CreateK8sTrafficSourcesTable';

export const KubernetesTrafficMigrations: (new () => MigrationInterface)[] = [
  CreateK8sTrafficSourcesTable1730000000060,
];

export { CreateK8sTrafficSourcesTable1730000000060 };
