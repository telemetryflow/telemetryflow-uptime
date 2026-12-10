import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("rds_pg_aws_credentials")
@Index(["organizationId"])
@Index(["organizationId", "credentialName"], { unique: true })
export class AwsCredentialTypeOrmEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "credential_name", length: 255 })
  credentialName: string;

  @Column({ name: "aws_region", length: 50 })
  awsRegion: string;

  @Column({ name: "access_key_id", length: 512 })
  accessKeyId: string;

  @Column({ name: "encrypted_secret_access_key", length: 1024 })
  encryptedSecretAccessKey: string;

  @Column({ name: "role_arn", length: 512, nullable: true })
  roleArn: string;

  @Column({ name: "external_id", length: 255, nullable: true })
  externalId: string;

  @Column({ name: "is_valid", default: false })
  isValid: boolean;

  @Column({ name: "last_validated_at", type: "timestamptz", nullable: true })
  lastValidatedAt: Date;

  @Column({ name: "aws_account_id", length: 20, nullable: true })
  awsAccountId: string;

  @Column({ name: "aws_user_arn", length: 512, nullable: true })
  awsUserArn: string;

  @Column({ name: "is_default", default: false })
  isDefault: boolean;

  @Column({ name: "tags", type: "jsonb", default: "'{}'" })
  tags: Record<string, string>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}
