import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — db_monitoring_aws_credentials table
 *
 * Stores AWS credentials (access keys or IAM role assumption) used to
 * connect to RDS PostgreSQL instances for monitoring.
 *
 * Note: This table is shared across multiple AWS RDS modules and uses
 * CREATE TABLE IF NOT EXISTS to avoid conflicts.
 */
export class CreateAwsCredentials1724012000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAwsCredentials1724012000001";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_monitoring_aws_credentials table...");

    const exists = await this.tableExists(
      queryRunner,
      "db_monitoring_aws_credentials",
    );

    if (!exists) {
      await queryRunner.createTable(
        new Table({
          name: "db_monitoring_aws_credentials",
          columns: [
            {
              name: "id",
              type: "uuid",
              isPrimary: true,
              generationStrategy: "uuid",
              default: "uuid_generate_v4()",
            },
            {
              name: "organization_id",
              type: "uuid",
              isNullable: false,
            },
            {
              name: "workspace_id",
              type: "uuid",
              isNullable: true,
            },
            {
              name: "name",
              type: "varchar",
              length: "255",
              isNullable: false,
            },
            {
              name: "credential_type",
              type: "varchar",
              length: "50",
              isNullable: false,
              comment: "access_key or role_assumption",
            },
            {
              name: "access_key_id",
              type: "varchar",
              length: "255",
              isNullable: true,
            },
            {
              name: "encrypted_secret_key",
              type: "text",
              isNullable: true,
            },
            {
              name: "role_arn",
              type: "varchar",
              length: "512",
              isNullable: true,
            },
            {
              name: "external_id",
              type: "varchar",
              length: "255",
              isNullable: true,
            },
            {
              name: "region",
              type: "varchar",
              length: "50",
              isNullable: false,
              default: "'us-east-1'",
            },
            {
              name: "is_valid",
              type: "boolean",
              default: false,
            },
            {
              name: "last_validated_at",
              type: "timestamptz",
              isNullable: true,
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
            {
              name: "deleted_at",
              type: "timestamptz",
              isNullable: true,
            },
          ],
        }),
        true,
      );

      this.log("db_monitoring_aws_credentials table created");
    } else {
      this.log(
        "db_monitoring_aws_credentials table already exists (shared table)",
      );
    }

    // Index on organization_id
    await this.createIndexIfNotExists(
      queryRunner,
      "db_monitoring_aws_credentials",
      new TableIndex({
        name: "IDX_db_monitoring_aws_credentials_org_id",
        columnNames: ["organization_id"],
      }),
    );

    // Unique constraint on (organization_id, name) where deleted_at IS NULL
    // Using a partial unique index via raw SQL
    const uniqueIndexExists = await queryRunner.query(
      `SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'db_monitoring_aws_credentials'
        AND indexname = 'UQ_db_monitoring_aws_credentials_org_name'
      )`,
    );

    if (!uniqueIndexExists[0]?.exists) {
      await queryRunner.query(
        `CREATE UNIQUE INDEX "UQ_db_monitoring_aws_credentials_org_name"
         ON db_monitoring_aws_credentials (organization_id, name)
         WHERE deleted_at IS NULL`,
      );
      this.log(
        "Created unique index UQ_db_monitoring_aws_credentials_org_name",
      );
    }

    this.log("db_monitoring_aws_credentials migration completed");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping db_monitoring_aws_credentials table...");
    await queryRunner.dropTable("db_monitoring_aws_credentials", true, true, true);
    this.log("db_monitoring_aws_credentials table dropped");
  }
}
