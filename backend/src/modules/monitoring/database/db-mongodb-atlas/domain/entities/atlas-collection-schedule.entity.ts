import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { AtlasConnectionEntity } from "./atlas-connection.entity";

@Entity("atlas_collection_schedules")
export class AtlasCollectionScheduleEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "connection_id" })
  connectionId: string;

  @Column({ length: 50, name: "collection_type" })
  collectionType: string;

  @Column({ default: 60, name: "interval_seconds" })
  intervalSeconds: number;

  @Column({ default: true, name: "is_active" })
  isActive: boolean;

  @Column({ type: "timestamptz", nullable: true, name: "last_run_at" })
  lastRunAt: Date;

  @Column({ type: "timestamptz", nullable: true, name: "next_run_at" })
  nextRunAt: Date;

  @Column({ type: "text", nullable: true, name: "last_error" })
  lastError: string;

  @Column({ default: 0, name: "error_count" })
  errorCount: number;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @ManyToOne(() => AtlasConnectionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "connection_id" })
  connection: AtlasConnectionEntity;
}
