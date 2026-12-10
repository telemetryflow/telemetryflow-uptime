import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  DependencyType,
  DependencyStatus,
} from "../../../domain/aggregates/ServiceDependency";

@Entity("service_map_dependencies")
@Index(["sourceServiceId"])
@Index(["targetServiceId"])
@Index(["organizationId"])
@Index(["status"])
export class ServiceDependencyEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "source_service_id", type: "uuid" })
  sourceServiceId: string;

  @Column({ name: "target_service_id", type: "uuid" })
  targetServiceId: string;

  @Column({ type: "enum", enum: DependencyType })
  type: DependencyType;

  @Column({ type: "enum", enum: DependencyStatus, default: DependencyStatus.ACTIVE })
  status: DependencyStatus;

  @Column({ length: 50, nullable: true })
  protocol: string;

  @Column({ name: "latency_ms", type: "decimal", precision: 10, scale: 2, nullable: true })
  latencyMs: number;

  @Column({ name: "error_rate", type: "decimal", precision: 5, scale: 2, nullable: true })
  errorRate: number;

  @Column({ name: "request_rate", type: "decimal", precision: 10, scale: 2, nullable: true })
  requestRate: number;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}
