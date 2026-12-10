import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkDiscoveryJobsTable1726000000050 implements MigrationInterface {
  name = 'CreateNetworkDiscoveryJobsTable1726000000050';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_discovery_jobs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        probe_id UUID NOT NULL,
        cidr_range VARCHAR(64) NOT NULL,
        protocols JSONB NOT NULL DEFAULT '[]',
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        hosts_scanned INTEGER NOT NULL DEFAULT 0,
        hosts_found INTEGER NOT NULL DEFAULT 0,
        devices_created INTEGER NOT NULL DEFAULT 0,
        started_at TIMESTAMPTZ,
        completed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_net_discovery_probe FOREIGN KEY (probe_id)
          REFERENCES network_probes(id) ON DELETE CASCADE,
        CONSTRAINT chk_net_discovery_status CHECK (status IN ('pending', 'running', 'completed', 'failed'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_discovery_org ON network_discovery_jobs(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_discovery_workspace ON network_discovery_jobs(workspace_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_discovery_probe ON network_discovery_jobs(probe_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_discovery_status ON network_discovery_jobs(status)`);
    await queryRunner.query(`CREATE INDEX idx_net_discovery_org_status ON network_discovery_jobs(organization_id, status)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_discovery_jobs`);
  }
}
