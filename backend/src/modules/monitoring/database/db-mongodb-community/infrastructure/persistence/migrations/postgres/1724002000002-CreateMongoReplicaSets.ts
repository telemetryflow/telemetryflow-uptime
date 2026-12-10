import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateMongoReplicaSets1724002000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateMongoReplicaSets1724002000002";
  moduleName = "monitoring-db-mongodb-community";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating mongo_replica_sets table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "mongo_replica_sets",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "member_count", type: "integer", default: 0 },
          { name: "primary_instance_id", type: "uuid", isNullable: true },
          { name: "status", type: "varchar", length: "20", default: "'unknown'" },
          {
            name: "config",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "created_at",
            type: "timestamptz",
            default: "now()",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            default: "now()",
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mongo_replica_sets",
      new TableIndex({
        name: "IDX_mongo_rs_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mongo_replica_sets",
      new TableIndex({
        name: "IDX_mongo_rs_name",
        columnNames: ["name"],
      }),
    );

    const hasOrgs = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
      )
      .then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "mongo_replica_sets",
        new TableForeignKey({
          name: "FK_mongo_rs_organization",
          columnNames: ["organization_id"],
          referencedTableName: "organizations",
          referencedColumnNames: ["organization_id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("mongo_replica_sets table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping mongo_replica_sets table...");
    await queryRunner.dropTable("mongo_replica_sets", true, true, true);
    this.log("mongo_replica_sets table dropped");
  }
}
