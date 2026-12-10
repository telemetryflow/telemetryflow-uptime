import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("virtual_machines")
@Index(["organizationId", "deletedAt"])
@Index(["name", "organizationId", "deletedAt"])
@Index(["provider", "organizationId", "deletedAt"])
@Index(["status", "organizationId", "deletedAt"])
@Index(["hostId", "organizationId", "deletedAt"])
export class VirtualMachineEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({
    type: "varchar",
    length: 255,
    nullable: true,
    name: "display_name",
  })
  displayName: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  hostname: string;

  @Column({ type: "jsonb", default: [], name: "ip_addresses" })
  ipAddresses: string[];

  @Column({ type: "varchar", length: 50 })
  provider: string;

  @Column({
    type: "varchar",
    length: 100,
    nullable: true,
    name: "instance_type",
  })
  instanceType: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  region: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  zone: string;

  @Column({ type: "varchar", length: 20, default: "unknown" })
  status: string;

  @Column({ type: "varchar", length: 50, name: "os_type" })
  osType: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "os_name" })
  osName: string;

  @Column({ type: "varchar", length: 100, nullable: true, name: "os_version" })
  osVersion: string;

  @Column({ type: "integer", nullable: true, name: "cpu_cores" })
  cpuCores: number;

  @Column({
    type: "decimal",
    precision: 10,
    scale: 2,
    nullable: true,
    name: "memory_gb",
  })
  memoryGb: number;

  @Column({
    type: "decimal",
    precision: 10,
    scale: 2,
    nullable: true,
    name: "disk_gb",
  })
  diskGb: number;

  @Column({ type: "uuid", nullable: true, name: "agent_id" })
  agentId: string;

  /**
   * OS-level hardware identifier from TFO-Agent (gopsutil HostID).
   * Linux: /etc/machine-id  |  macOS: hardware UUID  |  VM: DMI/BIOS UUID
   * Used as primary lookup key so VMs survive agent UUID changes on restart.
   */
  @Column({ type: "varchar", length: 255, nullable: true, name: "host_id" })
  hostId: string;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  tags: Record<string, string>;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "uuid", nullable: true, name: "workspace_id" })
  workspaceId: string;

  @Column({ type: "uuid", nullable: true, name: "tenant_id" })
  tenantId: string;

  @Column({ type: "timestamp", nullable: true, name: "last_seen" })
  lastSeen: Date;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ type: "timestamp", name: "deleted_at", nullable: true })
  deletedAt: Date;
}
