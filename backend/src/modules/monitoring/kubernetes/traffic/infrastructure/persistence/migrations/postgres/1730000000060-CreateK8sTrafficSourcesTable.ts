import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Latest traffic-source detection report per (organization, cluster).
 * One row per cluster; upserted by the agent-facing sources endpoint.
 */
export class CreateK8sTrafficSourcesTable1730000000060 implements MigrationInterface {
  name = 'CreateK8sTrafficSourcesTable1730000000060';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE k8s_traffic_sources (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        tenant_id UUID,
        cluster_id VARCHAR(255) NOT NULL,
        active VARCHAR(50) NOT NULL DEFAULT '',
        detected JSONB NOT NULL DEFAULT '[]',
        not_detected JSONB NOT NULL DEFAULT '[]',
        recommended JSONB,
        cluster_info JSONB,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_k8s_traffic_sources_org_cluster UNIQUE (organization_id, cluster_id)
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_k8s_traffic_sources_org ON k8s_traffic_sources(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_k8s_traffic_sources_cluster ON k8s_traffic_sources(cluster_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS k8s_traffic_sources`);
  }
}
