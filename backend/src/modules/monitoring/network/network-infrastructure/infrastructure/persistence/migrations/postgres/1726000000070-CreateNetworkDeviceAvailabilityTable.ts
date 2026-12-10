import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Wave 4 — device availability-state log.
 *
 * One row per device availability-state transition. `status` is the state that
 * BEGAN at `changed_at`; `previous_status` is the state it replaced.
 * `duration_seconds` is filled retroactively when the NEXT transition is
 * recorded (= how long THIS row's `status` lasted). The most-recent row stays
 * open (duration_seconds NULL) until the device transitions again.
 *
 * NOTE: BARE table names (no ${db} prefix) — this module's PG migrations follow
 * the platform net-inventory convention; ${db} is ClickHouse-only here. Also,
 * matching the existing network_sensors precedent, device_id carries NO
 * cross-module FK to the reused net-inventory `network_devices` table (avoids
 * cross-module migration-ordering coupling); the composite range index is the
 * primary access path.
 */
export class CreateNetworkDeviceAvailabilityTable1726000000070 implements MigrationInterface {
  name = 'CreateNetworkDeviceAvailabilityTable1726000000070';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_device_availability (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        device_id UUID NOT NULL,
        status VARCHAR(20) NOT NULL,
        changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        previous_status VARCHAR(20),
        duration_seconds INTEGER,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT chk_net_avail_status CHECK (status IN ('up', 'degraded', 'down', 'unknown')),
        CONSTRAINT chk_net_avail_prev_status CHECK (previous_status IS NULL OR previous_status IN ('up', 'degraded', 'down', 'unknown'))
      )
    `);

    // Primary range-query access path: per-device availability window scans.
    await queryRunner.query(
      `CREATE INDEX idx_net_avail_org_device_changed ON network_device_availability(organization_id, device_id, changed_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_net_avail_org_changed ON network_device_availability(organization_id, changed_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_net_avail_workspace ON network_device_availability(workspace_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_device_availability`);
  }
}
