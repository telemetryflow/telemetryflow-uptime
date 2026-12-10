import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index } from "typeorm";

@Entity("db_monitoring_aws_credentials")
export class AwsCredentialEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index("IDX_aws_cred_entity_org")
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: "credential_type", length: 50 })
  credentialType: string;

  @Column({ name: "access_key_id", length: 255, nullable: true })
  accessKeyId: string;

  @Column({ name: "encrypted_secret_key", type: "text", nullable: true })
  encryptedSecretKey: string;

  @Column({ name: "role_arn", length: 512, nullable: true })
  roleArn: string;

  @Column({ name: "external_id", length: 255, nullable: true })
  externalId: string;

  @Column({ length: 50, default: "us-east-1" })
  region: string;

  @Column({ name: "is_valid", default: false })
  isValid: boolean;

  @Column({ name: "last_validated_at", type: "timestamptz", nullable: true })
  lastValidatedAt: Date;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;
}
