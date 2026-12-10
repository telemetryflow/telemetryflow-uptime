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

@Entity("mongo_instances")
@Index(["organizationId", "status"])
@Index(["organizationId", "replicaSet"])
export class MongoInstanceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "instance_address", length: 500 })
  instanceAddress: string;

  @Column({ name: "replica_set", length: 255, nullable: true })
  replicaSet: string;

  @Column({ name: "member_state", length: 50, default: "unknown" })
  memberState: string;

  @Column({ name: "mongodb_version", length: 50, nullable: true })
  mongodbVersion: string;

  @Column({ name: "is_mongos", type: "boolean", default: false })
  isMongos: boolean;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ length: 20, default: "unknown" })
  status: string;

  @Column({ type: "jsonb", default: "{}" })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
