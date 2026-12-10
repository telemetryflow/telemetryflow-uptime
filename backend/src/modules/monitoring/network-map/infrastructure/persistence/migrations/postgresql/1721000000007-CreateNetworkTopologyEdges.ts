import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Network Monitoring (NWM) Migration: bi-temporal L2/L3 topology edges.
 * Timestamp: 1721000000007 (Network Map module range)
 *
 * Creates `network_topology_edges` — discovered device-to-device links (LLDP /
 * CDP / ARP / FDB). Bi-temporal (`valid_from`/`valid_to`) so the topology graph
 * can replay "as-of" a timestamp and a `TopologyChanged` diff can close an old
 * edge (set valid_to) and open a new one instead of hard-deleting. Real
 * discovery only — table stays empty until the topology collector runs.
 */
export class CreateNetworkTopologyEdges1721000000007
  implements MigrationInterface
{
  name = "CreateNetworkTopologyEdges1721000000007";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS network_topology_edges (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        src_device_id     UUID NOT NULL,
        dst_device_id     UUID NOT NULL,
        src_if_index      INTEGER,
        src_if_name       VARCHAR(128),
        dst_if_index      INTEGER,
        dst_if_name       VARCHAR(128),
        discovery         VARCHAR(16) NOT NULL DEFAULT 'lldp',
        link_speed_bps    BIGINT,
        status            VARCHAR(16) NOT NULL DEFAULT 'up',
        metadata          JSONB NOT NULL DEFAULT '{}'::jsonb,
        -- bi-temporal validity
        valid_from        TIMESTAMPTZ NOT NULL DEFAULT now(),
        valid_to          TIMESTAMPTZ,
        -- multi-tenant scoping
        organization_id   UUID NOT NULL,
        workspace_id      UUID,
        tenant_id         UUID,
        -- audit
        created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        deleted_at        TIMESTAMPTZ
      )
    `);

    // Current-topology lookups: edges still open (valid_to IS NULL) per org/device.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_topology_edges_org_src ON network_topology_edges (organization_id, src_device_id) WHERE valid_to IS NULL AND deleted_at IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_topology_edges_org_dst ON network_topology_edges (organization_id, dst_device_id) WHERE valid_to IS NULL AND deleted_at IS NULL`,
    );
    // As-of replay: scan by validity window.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_topology_edges_validity ON network_topology_edges (organization_id, valid_from, valid_to)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_topology_edges_validity`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_topology_edges_org_dst`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_topology_edges_org_src`);
    await queryRunner.query(`DROP TABLE IF EXISTS network_topology_edges`);
  }
}
