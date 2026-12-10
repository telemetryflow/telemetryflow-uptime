import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("subscription_usage")
@Index(["organizationId"])
@Index(["subscriptionId"])
@Index(["organizationId", "periodStart", "periodEnd"])
export class UsageEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "subscription_id", type: "uuid" })
  subscriptionId: string;

  @Column({ name: "period_start", type: "timestamptz" })
  periodStart: Date;

  @Column({ name: "period_end", type: "timestamptz" })
  periodEnd: Date;

  @Column({ type: "jsonb", default: "{}" })
  metrics: Record<string, number>;

  @Column({ name: "last_updated", type: "timestamptz" })
  lastUpdated: Date;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}

@Entity("subscription_usage_snapshots")
@Index(["organizationId"])
@Index(["subscriptionId"])
@Index(["snapshotAt"])
export class UsageSnapshotEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "subscription_id", type: "uuid" })
  subscriptionId: string;

  @Column({ name: "period_start", type: "timestamptz" })
  periodStart: Date;

  @Column({ name: "period_end", type: "timestamptz" })
  periodEnd: Date;

  @Column({ type: "jsonb", default: "{}" })
  metrics: Record<string, number>;

  @Column({ name: "snapshot_at", type: "timestamptz" })
  snapshotAt: Date;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}
