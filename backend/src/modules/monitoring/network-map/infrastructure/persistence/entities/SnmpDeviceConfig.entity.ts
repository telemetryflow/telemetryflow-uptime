import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { NetworkNodeEntity } from "./NetworkNode.entity";

export enum SnmpVersion {
  V1 = "v1",
  V2C = "v2c",
  V3 = "v3",
}

export enum SnmpAuthProtocol {
  MD5 = "MD5",
  SHA = "SHA",
  SHA256 = "SHA256",
  SHA512 = "SHA512",
}

export enum SnmpPrivProtocol {
  DES = "DES",
  AES = "AES",
  AES256 = "AES256",
}

export enum SnmpSecurityLevel {
  NO_AUTH_NO_PRIV = "noAuthNoPriv",
  AUTH_NO_PRIV = "authNoPriv",
  AUTH_PRIV = "authPriv",
}

@Entity("network_map_snmp_configs")
@Index(["organizationId"])
@Index(["enabled"])
export class SnmpDeviceConfigEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "node_id", type: "uuid" })
  nodeId: string;

  @ManyToOne(() => NetworkNodeEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "node_id" })
  node: NetworkNodeEntity;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ type: "enum", enum: SnmpVersion, default: SnmpVersion.V2C })
  version: SnmpVersion;

  @Column({ length: 255 })
  host: string;

  @Column({ type: "int", default: 161 })
  port: number;

  // SNMPv2c / v1
  @Column({ length: 255, nullable: true })
  community: string;

  // SNMPv3
  @Column({ name: "security_name", length: 255, nullable: true })
  securityName: string;

  @Column({
    name: "auth_protocol",
    type: "varchar",
    length: 16,
    nullable: true,
  })
  authProtocol: SnmpAuthProtocol | null;

  @Column({ name: "auth_key", length: 255, nullable: true })
  authKey: string;

  @Column({
    name: "priv_protocol",
    type: "varchar",
    length: 16,
    nullable: true,
  })
  privProtocol: SnmpPrivProtocol | null;

  @Column({ name: "priv_key", length: 255, nullable: true })
  privKey: string;

  @Column({
    name: "security_level",
    type: "varchar",
    length: 32,
    nullable: true,
  })
  securityLevel: SnmpSecurityLevel | null;

  // Polling
  @Column({ name: "poll_interval_sec", type: "int", default: 60 })
  pollIntervalSec: number;

  @Column({ default: true })
  enabled: boolean;

  /** Optional OID overrides: { [oidName]: "1.3.6.1...." } */
  @Column({ name: "custom_oids", type: "jsonb", nullable: true })
  customOids: Record<string, string> | null;

  // Status tracking
  @Column({ name: "last_polled_at", type: "timestamptz", nullable: true })
  lastPolledAt: Date | null;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError: string | null;

  @Column({ name: "consecutive_errors", type: "int", default: 0 })
  consecutiveErrors: number;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;
}
