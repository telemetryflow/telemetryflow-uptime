import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

/**
 * ITSM connector config. The `encrypted_credentials` / `encrypted_webhook_secret`
 * columns hold an AES-256-GCM ciphertext envelope ({ iv, tag, data }) produced by
 * CredentialCipher — NEVER plaintext credentials. No raw username/password/token/
 * api-key column exists on this table.
 */
@Entity("irm_itsm_connections")
@Index("IDX_irm_itsm_conn_org", ["organizationId"])
@Index("IDX_irm_itsm_conn_org_provider", ["organizationId", "provider"])
export class ItsmConnectionEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  /** servicenow | jira */
  @Column({ length: 32 })
  provider: string;

  @Column({ length: 200 })
  name: string;

  @Column({ name: "base_url", length: 1024 })
  baseUrl: string;

  /** Opaque encrypted credential envelope — never plaintext. */
  @Column({ name: "encrypted_credentials", type: "jsonb" })
  encryptedCredentials: Record<string, unknown>;

  @Column({ name: "project_key", length: 128, nullable: true })
  projectKey: string | null;

  /** Opaque encrypted inbound-webhook shared secret — never plaintext. */
  @Column({ name: "encrypted_webhook_secret", type: "jsonb", nullable: true })
  encryptedWebhookSecret: Record<string, unknown> | null;

  @Column({ type: "boolean", default: true })
  enabled: boolean;

  /** outbound | inbound | bidirectional */
  @Column({ name: "sync_direction", length: 20, default: "bidirectional" })
  syncDirection: string;

  @Column({ type: "jsonb", default: {} })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
