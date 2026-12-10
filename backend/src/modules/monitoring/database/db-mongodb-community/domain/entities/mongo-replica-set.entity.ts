import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("mongo_replica_sets")
@Index(["organizationId", "name"])
export class MongoReplicaSetEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: "member_count", default: 0 })
  memberCount: number;

  @Column({ name: "primary_instance_id", type: "uuid", nullable: true })
  primaryInstanceId: string;

  @Column({ length: 20, default: "unknown" })
  status: string;

  @Column({ type: "jsonb", default: "{}" })
  config: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
