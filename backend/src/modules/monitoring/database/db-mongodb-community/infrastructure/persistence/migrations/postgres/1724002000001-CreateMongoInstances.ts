import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateMongoInstances1724002000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateMongoInstances1724002000001";
  moduleName = "monitoring-db-mongodb-community";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating mongo_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "mongo_instances",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "instance_address", type: "varchar", length: "500", isNullable: false },
          { name: "replica_set", type: "varchar", length: "255", isNullable: true },
          { name: "member_state", type: "varchar", length: "50", default: "'unknown'" },
          { name: "mongodb_version", type: "varchar", length: "50", isNullable: true },
          { name: "is_mongos", type: "boolean", default: false },
          { name: "last_seen_at", type: "timestamptz", isNullable: true },
          { name: "status", type: "varchar", length: "20", default: "'unknown'" },
          {
            name: "metadata",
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
      "mongo_instances",
      new TableIndex({
        name: "IDX_mongo_instances_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mongo_instances",
      new TableIndex({
        name: "IDX_mongo_instances_address",
        columnNames: ["instance_address"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mongo_instances",
      new TableIndex({
        name: "IDX_mongo_instances_replica_set",
        columnNames: ["replica_set"],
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
        "mongo_instances",
        new TableForeignKey({
          name: "FK_mongo_instances_organization",
          columnNames: ["organization_id"],
          referencedTableName: "organizations",
          referencedColumnNames: ["organization_id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("mongo_instances table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping mongo_instances table...");
    await queryRunner.dropTable("mongo_instances", true, true, true);
    this.log("mongo_instances table dropped");
  }
}
