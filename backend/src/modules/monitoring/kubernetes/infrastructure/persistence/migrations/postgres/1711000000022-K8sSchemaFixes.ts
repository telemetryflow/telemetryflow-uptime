import { MigrationInterface, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * K8s Schema Fixes
 *
 * 1. kubernetes_deployments.namespace_id  → nullable (deployments may arrive before namespace is resolved)
 * 2. kubernetes_persistent_volume_claims.namespace_id → nullable (same reason)
 * 3. kubernetes_nodes.internal_ip         → new VARCHAR column (from SyncNodeDto.internal_ip)
 * 4. kubernetes_pods.start_time           → new TIMESTAMP column (for pod age calculation)
 */
export class K8sSchemaFixes1711000000022
  extends BaseMigration
  implements MigrationInterface
{
  name = "K8sSchemaFixes1711000000022";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Applying K8s schema fixes...");

    // 1. Make namespace_id nullable on kubernetes_deployments
    await queryRunner.query(`
      ALTER TABLE kubernetes_deployments
        ALTER COLUMN namespace_id DROP NOT NULL
    `);

    // 2. Make namespace_id nullable on kubernetes_persistent_volume_claims
    await queryRunner.query(`
      ALTER TABLE kubernetes_persistent_volume_claims
        ALTER COLUMN namespace_id DROP NOT NULL
    `);

    // 3. Add internal_ip to kubernetes_nodes (stores primary node IP from agent)
    await queryRunner.query(`
      ALTER TABLE kubernetes_nodes
        ADD COLUMN IF NOT EXISTS internal_ip VARCHAR(45)
    `);

    // 4. Add start_time to kubernetes_pods (ISO8601 pod start for age calculation)
    await queryRunner.query(`
      ALTER TABLE kubernetes_pods
        ADD COLUMN IF NOT EXISTS start_time TIMESTAMP
    `);

    this.log("K8s schema fixes applied successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Reverting K8s schema fixes...");

    await queryRunner.query(`
      ALTER TABLE kubernetes_pods DROP COLUMN IF EXISTS start_time
    `);
    await queryRunner.query(`
      ALTER TABLE kubernetes_nodes DROP COLUMN IF EXISTS internal_ip
    `);
    await queryRunner.query(`
      ALTER TABLE kubernetes_persistent_volume_claims
        ALTER COLUMN namespace_id SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE kubernetes_deployments
        ALTER COLUMN namespace_id SET NOT NULL
    `);

    this.log("K8s schema fixes reverted");
  }
}
