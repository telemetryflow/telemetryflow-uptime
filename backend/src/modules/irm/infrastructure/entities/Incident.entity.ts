import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("irm_incidents")
@Index("IDX_irm_incidents_org_status", ["organizationId", "status"])
@Index("UQ_irm_incidents_open_key", ["organizationId", "correlationKey"], {
  unique: true,
  where: "status <> 'resolved' AND deleted_at IS NULL",
})
export class IncidentEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ name: "correlation_key", length: 512 })
  correlationKey: string;

  @Column({ length: 512 })
  title: string;

  /** critical | warning | info */
  @Column({ length: 20 })
  severity: string;

  /** open | acknowledged | resolved */
  @Column({ length: 20, default: "open" })
  status: string;

  @Column({ name: "alert_instance_ids", type: "jsonb", default: [] })
  alertInstanceIds: string[];

  @Column({ name: "first_seen_at", type: "timestamptz" })
  firstSeenAt: Date;

  @Column({ name: "last_seen_at", type: "timestamptz" })
  lastSeenAt: Date;

  @Column({ name: "acknowledged_at", type: "timestamptz", nullable: true })
  acknowledgedAt: Date | null;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
