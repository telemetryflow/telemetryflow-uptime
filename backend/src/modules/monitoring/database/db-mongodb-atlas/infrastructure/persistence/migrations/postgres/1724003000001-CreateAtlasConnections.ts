import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAtlasConnections1724003000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAtlasConnections1724003000001";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating atlas_connections table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "atlas_connections",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: false },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "atlas_group_id", type: "varchar", length: "24", isNullable: false },
          { name: "atlas_org_id", type: "varchar", length: "24", isNullable: true },
          { name: "public_key", type: "varchar", length: "50", isNullable: false },
          { name: "encrypted_private_key", type: "text", isNullable: false },
          { name: "encryption_iv", type: "varchar", length: "64", isNullable: false },
          { name: "encryption_auth_tag", type: "varchar", length: "64", isNullable: false },
          { name: "status", type: "varchar", length: "20", default: "'active'" },
          { name: "last_sync_at", type: "timestamptz", isNullable: true },
          { name: "last_error", type: "text", isNullable: true },
          { name: "collection_interval", type: "integer", default: 60 },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
        uniques: [
          { name: "UQ_atlas_connections_workspace_name", columnNames: ["workspace_id", "name"] },
        ],
      }),
    );

    const indexes = [
      { name: "IDX_atlas_connections_org_id", column: "organization_id" },
      { name: "IDX_atlas_connections_workspace_id", column: "workspace_id" },
      { name: "IDX_atlas_connections_status", column: "status" },
    ];

    for (const idx of indexes) {
      await this.createIndexIfNotExists(queryRunner, "atlas_connections", new TableIndex({
        name: idx.name, columnNames: [idx.column],
      }));
    }

    const hasOrgs = await queryRunner.query(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
    ).then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(queryRunner, "atlas_connections", new TableForeignKey({
        name: "FK_atlas_connections_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }));
    }

    this.log("atlas_connections table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping atlas_connections table...");
    await queryRunner.dropTable("atlas_connections", true, true, true);
    this.log("atlas_connections table dropped");
  }
}
