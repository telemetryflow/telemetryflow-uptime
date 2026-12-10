import { MigrationInterface, QueryRunner, TableColumn, TableIndex } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * Adds host_id column to virtual_machines for stable identity resolution.
 *
 * host_id stores the OS-level hardware identifier sent by the TFO-Agent on
 * every heartbeat (gopsutil HostID: /etc/machine-id on Linux, hardware UUID
 * on macOS, DMI UUID on VMs). This allows the backend to correlate a VM across
 * agent restarts or redeployments where the agent_id UUID may change.
 *
 * Lookup priority in SyncVMFromHeartbeat:
 *   1. host_id  (stable, hardware-bound)
 *   2. agent_id (backward-compat, UUIDv5-derived from 1.1.7+)
 *   3. create   (first-time registration)
 */
export class AddHostIdToVMs1711000000032
  extends BaseMigration
  implements MigrationInterface
{
  name = "AddHostIdToVMs1711000000032";
  moduleName = "monitoring-vm";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Adding host_id column to virtual_machines...");

    await this.addColumnIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableColumn({
        name: "host_id",
        type: "varchar",
        length: "255",
        isNullable: true,
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableIndex({
        name: "IDX_vms_host_id_org_deleted",
        columnNames: ["host_id", "organization_id", "deleted_at"],
      }),
    );

    this.log("host_id column added to virtual_machines");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Removing host_id column from virtual_machines...");
    await queryRunner.dropIndex("virtual_machines", "IDX_vms_host_id_org_deleted");
    await queryRunner.dropColumn("virtual_machines", "host_id");
    this.log("host_id column removed from virtual_machines");
  }
}
