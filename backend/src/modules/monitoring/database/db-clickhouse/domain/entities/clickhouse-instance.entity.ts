import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { DatabaseInstanceEntity } from "../../../db-inventory/infrastructure/persistence/entities/DatabaseInstance.entity";

@Entity("db_clickhouse_instance_metadata")
@Index(["instanceId"], { unique: true })
export class ClickHouseInstance {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "instance_id", type: "uuid" })
  instanceId: string;

  @Column({ name: "http_port", default: 8123 })
  httpPort: number;

  @Column({ name: "native_port", default: 9000 })
  nativePort: number;

  @Column({ name: "cluster_name", length: 255, nullable: true })
  clusterName: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "status", length: 50, default: "unknown" })
  status: string;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ name: "name", length: 255, nullable: true })
  name: string;

  @Column({ name: "metadata", type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;

  @ManyToOne(() => DatabaseInstanceEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "instance_id" })
  instance: DatabaseInstanceEntity;
}
