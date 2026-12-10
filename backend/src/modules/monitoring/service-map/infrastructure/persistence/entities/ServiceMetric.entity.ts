import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("service_map_metrics")
@Index(["serviceId", "timestamp"])
@Index(["organizationId"])
export class ServiceMetricEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "service_id", type: "uuid" })
  serviceId: string;

  @Column({ name: "health_score", type: "decimal", precision: 5, scale: 2 })
  healthScore: number;

  @Column({ type: "decimal", precision: 5, scale: 2 })
  uptime: number;

  @Column({ name: "avg_latency", type: "decimal", precision: 10, scale: 2 })
  avgLatency: number;

  @Column({ name: "error_rate", type: "decimal", precision: 5, scale: 2 })
  errorRate: number;

  @Column({ name: "request_rate", type: "decimal", precision: 10, scale: 2 })
  requestRate: number;

  @Column({ type: "timestamptz" })
  timestamp: Date;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}
