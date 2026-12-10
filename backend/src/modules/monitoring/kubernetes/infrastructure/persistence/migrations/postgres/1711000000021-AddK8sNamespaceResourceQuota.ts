import { MigrationInterface, QueryRunner } from "typeorm";

export class AddK8sNamespaceResourceQuota1711000000021 implements MigrationInterface {
  name = "AddK8sNamespaceResourceQuota1711000000021";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE kubernetes_namespaces
      ADD COLUMN IF NOT EXISTS resource_quota jsonb DEFAULT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE kubernetes_namespaces
      DROP COLUMN IF EXISTS resource_quota
    `);
  }
}
