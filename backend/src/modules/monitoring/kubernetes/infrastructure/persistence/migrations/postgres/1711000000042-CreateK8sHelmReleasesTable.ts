import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Helm releases installed in a cluster. One row per (cluster, namespace, name).
 */
export class CreateK8sHelmReleasesTable1711000000042
  implements MigrationInterface
{
  name = "CreateK8sHelmReleasesTable1711000000042";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS k8s_helm_releases (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        cluster_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        namespace VARCHAR(255) NOT NULL,
        chart VARCHAR(255) NOT NULL,
        version VARCHAR(100) NOT NULL DEFAULT '',
        app_version VARCHAR(100) NOT NULL DEFAULT '',
        status VARCHAR(50) NOT NULL DEFAULT 'deployed',
        revision INT NOT NULL DEFAULT 1,
        notes TEXT NOT NULL DEFAULT '',
        updated_at_helm TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_k8s_helm_releases UNIQUE (cluster_id, namespace, name)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_k8s_helm_releases_org ON k8s_helm_releases(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_k8s_helm_releases_cluster ON k8s_helm_releases(cluster_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS k8s_helm_releases`);
  }
}
