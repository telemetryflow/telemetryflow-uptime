import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Kubernetes NetworkPolicies. One row per (cluster, namespace, name).
 */
export class CreateK8sNetworkPoliciesTable1711000000043
  implements MigrationInterface
{
  name = "CreateK8sNetworkPoliciesTable1711000000043";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS k8s_network_policies (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        cluster_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        namespace VARCHAR(255) NOT NULL,
        pod_selector TEXT NOT NULL DEFAULT '',
        policy_types VARCHAR(100) NOT NULL DEFAULT '',
        ingress_rules INT NOT NULL DEFAULT 0,
        egress_rules INT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        spec JSONB,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_k8s_network_policies UNIQUE (cluster_id, namespace, name)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_k8s_network_policies_org ON k8s_network_policies(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_k8s_network_policies_cluster ON k8s_network_policies(cluster_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS k8s_network_policies`);
  }
}
