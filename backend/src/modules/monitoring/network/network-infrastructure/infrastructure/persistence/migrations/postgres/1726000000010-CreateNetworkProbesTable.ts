import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkProbesTable1726000000010 implements MigrationInterface {
  name = 'CreateNetworkProbesTable1726000000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_probes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        name VARCHAR(255) NOT NULL,
        agent_id VARCHAR(255),
        status VARCHAR(20) NOT NULL DEFAULT 'unknown',
        last_seen_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT uq_net_probe_org_name UNIQUE (organization_id, name),
        CONSTRAINT chk_net_probe_status CHECK (status IN ('up', 'degraded', 'down', 'unknown'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_probes_org ON network_probes(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_probes_workspace ON network_probes(workspace_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_probes_status ON network_probes(status)`);
    await queryRunner.query(`CREATE INDEX idx_net_probes_agent ON network_probes(agent_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_probes_org_status ON network_probes(organization_id, status)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_probes`);
  }
}
