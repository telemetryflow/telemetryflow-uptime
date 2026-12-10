import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index } from "typeorm";

@Entity("atlas_connections")
@Index("IDX_atlas_conn_org_status", ["organizationId", "status"])
@Index("UQ_atlas_connections_workspace_name", ["workspaceId", "name"], { unique: true })
export class AtlasConnectionEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "organization_id" })
  @Index("IDX_atlas_connections_org_id")
  organizationId: string;

  @Column({ type: "uuid", name: "workspace_id" })
  @Index("IDX_atlas_connections_workspace_id")
  workspaceId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 24, name: "atlas_group_id" })
  atlasGroupId: string;

  @Column({ length: 24, nullable: true, name: "atlas_org_id" })
  atlasOrgId: string;

  @Column({ length: 50, name: "public_key" })
  publicKey: string;

  @Column({ type: "text", name: "encrypted_private_key" })
  encryptedPrivateKey: string;

  @Column({ length: 64, name: "encryption_iv" })
  encryptionIv: string;

  @Column({ length: 64, name: "encryption_auth_tag" })
  encryptionAuthTag: string;

  @Column({ length: 20, default: "active" })
  @Index("IDX_atlas_connections_status")
  status: string;

  @Column({ type: "timestamptz", nullable: true, name: "last_sync_at" })
  lastSyncAt: Date;

  @Column({ type: "text", nullable: true, name: "last_error" })
  lastError: string;

  @Column({ default: 60, name: "collection_interval" })
  collectionInterval: number;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;
}
