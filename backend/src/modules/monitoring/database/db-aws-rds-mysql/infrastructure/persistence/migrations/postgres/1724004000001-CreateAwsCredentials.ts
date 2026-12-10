import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAwsCredentials1724004000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAwsCredentials1724004000001";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_monitoring_aws_credentials table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "db_monitoring_aws_credentials",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "credential_type", type: "varchar", length: "50", isNullable: false },
          { name: "access_key_id", type: "varchar", length: "255", isNullable: true },
          { name: "encrypted_secret_key", type: "text", isNullable: true },
          { name: "role_arn", type: "varchar", length: "512", isNullable: true },
          { name: "external_id", type: "varchar", length: "255", isNullable: true },
          { name: "region", type: "varchar", length: "50", isNullable: false, default: "'us-east-1'" },
          { name: "is_valid", type: "boolean", default: false },
          { name: "last_validated_at", type: "timestamptz", isNullable: true },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
        uniques: [
          { name: "UQ_db_aws_creds_org_name", columnNames: ["organization_id", "name"] },
        ],
      }),
    );

    await this.createIndexIfNotExists(queryRunner, "db_monitoring_aws_credentials", new TableIndex({
      name: "IDX_db_aws_creds_org_id", columnNames: ["organization_id"],
    }));

    const hasOrgs = await queryRunner.query(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
    ).then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(queryRunner, "db_monitoring_aws_credentials", new TableForeignKey({
        name: "FK_db_aws_creds_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }));
    }

    this.log("db_monitoring_aws_credentials table created");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("db_monitoring_aws_credentials", true, true, true);
  }
}
